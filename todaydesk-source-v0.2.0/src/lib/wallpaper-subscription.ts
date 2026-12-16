/**
 * 在线壁纸的订阅状态：当前照片存在 storage 的 AppState.wallpaperPhoto 里（随备份/同步），
 * 这里的 loading / error 只是本次会话的临时状态。
 */
import { useSyncExternalStore } from "react";
import { getSnapshot, setState } from "./storage";
import {
  fetchWallpaperPhoto,
  getWallpaperSource,
  wallpaperErrorMessage,
  type WallpaperPhoto,
  type WallpaperSourceId,
} from "./wallpaper-sources";

export type WallpaperLoadState = {
  source: WallpaperSourceId | null;
  loading: boolean;
  error: string;
};

let loadState: WallpaperLoadState = { source: null, loading: false, error: "" };
const listeners = new Set<() => void>();

function setLoadState(next: WallpaperLoadState): void {
  loadState = next;
  for (const listener of listeners) listener();
}

function subscribeLoad(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useWallpaperLoadState(): WallpaperLoadState {
  return useSyncExternalStore(subscribeLoad, () => loadState, () => loadState);
}

function chromePermissionsAvailable(): boolean {
  return typeof chrome !== "undefined" && !!chrome.permissions;
}

async function hasHostPermission(origins: string[]): Promise<boolean> {
  if (!chromePermissionsAvailable()) return true;
  try {
    return await chrome.permissions.contains({ origins });
  } catch {
    return false;
  }
}

async function requestHostPermission(origins: string[]): Promise<boolean> {
  if (!chromePermissionsAvailable()) return true;
  try {
    return await chrome.permissions.request({ origins });
  } catch {
    return false;
  }
}

let requestSeq = 0;
let inflight: { source: WallpaperSourceId; fresh: boolean; seq: number; promise: Promise<boolean> } | null = null;

/**
 * 获取并保存一张壁纸照片。同一个源、同一种请求正在路上时复用那次请求。
 * 返回是否成功；失败原因写入 loadState.error。
 */
export function loadWallpaperPhoto(
  source: WallpaperSourceId,
  options: { fresh?: boolean } = {},
): Promise<boolean> {
  const fresh = options.fresh === true;
  if (inflight && inflight.source === source && (!fresh || inflight.fresh)) return inflight.promise;

  const seq = ++requestSeq;
  setLoadState({ source, loading: true, error: "" });
  let promise!: Promise<boolean>;
  promise = (async () => {
    try {
      const def = getWallpaperSource(source);
      if (def?.origins?.length && !(await hasHostPermission(def.origins))) {
        throw new Error(`还没有获得「${def.name}」的站点访问许可：请重新点一次壁纸卡片，并在 Chrome 弹窗里选择「允许」`);
      }
      const current = getSnapshot();
      const previous = current.wallpaperPhoto;
      const photo: WallpaperPhoto = await fetchWallpaperPhoto(source, {
        fresh,
        excludeUrl: previous && previous.source === source ? previous.url : undefined,
      });
      if (seq !== requestSeq || getSnapshot().settings.wallpaperSource !== source) {
        if (seq === requestSeq) setLoadState({ source: null, loading: false, error: "" });
        return false;
      }
      setState({ wallpaperPhoto: photo });
      setLoadState({ source, loading: false, error: "" });
      return true;
    } catch (error) {
      if (seq === requestSeq) {
        if (getSnapshot().settings.wallpaperSource === source) {
          setLoadState({ source, loading: false, error: wallpaperErrorMessage(error) });
        } else {
          setLoadState({ source: null, loading: false, error: "" });
        }
      }
      return false;
    } finally {
      if (inflight?.seq === seq) inflight = null;
    }
  })();
  inflight = { source, fresh, seq, promise };
  return promise;
}

/** 用户点选一张在线壁纸卡片：先申请该源的站点访问许可，再切换订阅并立即抓一张。 */
export async function subscribeWallpaperSource(source: WallpaperSourceId): Promise<boolean> {
  const def = getWallpaperSource(source);
  if (!def) return false;
  setLoadState({ source, loading: true, error: "" });
  if (def.origins?.length) {
    const granted = await requestHostPermission(def.origins);
    if (!granted) {
      setLoadState({
        source,
        loading: false,
        error: `未获得「${def.name}」的站点访问许可，壁纸没有切换。请再点一次，并在 Chrome 弹窗里选择「允许」。`,
      });
      return false;
    }
  }
  setState((prev) => ({
    settings: { ...prev.settings, wallpaperSource: source },
    wallpaperPhoto: null,
  }));
  return loadWallpaperPhoto(source, { fresh: false });
}

/** 取消正在进行的在线请求并清掉临时状态（不改变用户设置；切到自定义背景时也要调用）。 */
export function clearWallpaperRequestState(): void {
  requestSeq += 1;
  inflight = null;
  setLoadState({ source: null, loading: false, error: "" });
}

/** 点内置壁纸 = 取消在线订阅，回到完全离线的内置背景。 */
export function setBuiltinWallpaper(id: string): void {
  clearWallpaperRequestState();
  setState((prev) => ({
    settings: { ...prev.settings, wallpaper: id, wallpaperSource: "builtin" },
    wallpaperPhoto: null,
  }));
}
