/**
 * 自定义背景：从本机选的图片 / 视频，原文件只存在 chrome-extension 自己的 IndexedDB。
 * 不上传、不经过网络，也不进 chrome.storage（那里有 100KB 的账号同步配额）。
 * 设置里只同步 wallpaperSource = "custom" 这个标记，文件本身按浏览器 / 设备各自保存。
 */
import { useSyncExternalStore } from "react";
import { getSnapshot, setState } from "./storage";
import { clearWallpaperRequestState } from "./wallpaper-subscription";

export type CustomWallpaperKind = "image" | "video";

export type CustomWallpaperMeta = {
  name: string;
  kind: CustomWallpaperKind;
  mime: string;
  size: number;
  createdAt: number;
};

export type CustomWallpaperState = {
  status: "idle" | "loading" | "ready" | "empty" | "saving" | "error";
  meta: CustomWallpaperMeta | null;
  url: string | null;
  error: string;
};

export const CUSTOM_WALLPAPER_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,.webm,image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm";
export const CUSTOM_WALLPAPER_MAX_BYTES = 512 * 1024 * 1024;

const DB_NAME = "todaydesk-wallpapers";
const DB_VERSION = 1;
const STORE_NAME = "uploads";
const RECORD_KEY = "current";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const EXTENSION_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  mp4: "video/mp4",
  webm: "video/webm",
};

type StoredCustomWallpaper = CustomWallpaperMeta & { blob: Blob };

let current: CustomWallpaperState = { status: "idle", meta: null, url: null, error: "" };
const listeners = new Set<() => void>();

function emit(next: CustomWallpaperState): void {
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCustomWallpaper(): CustomWallpaperState {
  return useSyncExternalStore(subscribe, () => current, () => current);
}

function metaOf(record: StoredCustomWallpaper): CustomWallpaperMeta {
  return {
    name: record.name,
    kind: record.kind,
    mime: record.mime,
    size: record.size,
    createdAt: record.createdAt,
  };
}

function isStoredRecord(value: unknown): value is StoredCustomWallpaper {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<StoredCustomWallpaper>;
  return (
    typeof record.name === "string" &&
    (record.kind === "image" || record.kind === "video") &&
    typeof record.mime === "string" &&
    typeof record.size === "number" &&
    typeof record.createdAt === "number" &&
    record.blob instanceof Blob
  );
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("无法打开本机背景库"));
  });
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

function readRecord(): Promise<StoredCustomWallpaper | null> {
  return openDb().then(
    (db) =>
      new Promise<StoredCustomWallpaper | null>((resolve, reject) => {
        const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(RECORD_KEY);
        request.onsuccess = () => resolve(isStoredRecord(request.result) ? request.result : null);
        request.onerror = () => reject(request.error ?? new Error("无法读取本机背景"));
      }),
  );
}

function writeRecord(record: StoredCustomWallpaper): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put(record, RECORD_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("无法保存本机背景"));
        transaction.onabort = () => reject(transaction.error ?? new Error("无法保存本机背景"));
      }),
  );
}

function deleteRecord(): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).delete(RECORD_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("无法移除本机背景"));
        transaction.onabort = () => reject(transaction.error ?? new Error("无法移除本机背景"));
      }),
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "未知错误";
}

let loadPromise: Promise<void> | null = null;

/** 首次进入或设置面板打开时读取已保存的文件；已读过（含空）就不重复查库。 */
export function ensureCustomWallpaperLoaded(force = false): Promise<void> {
  if (loadPromise) return loadPromise;
  if (!force && current.status !== "idle" && current.status !== "error") return Promise.resolve();
  loadPromise = (async () => {
    try {
      const record = await readRecord();
      if (!record) {
        if (current.url) URL.revokeObjectURL(current.url);
        emit({ status: "empty", meta: null, url: null, error: "" });
        return;
      }
      const nextUrl = URL.createObjectURL(record.blob);
      if (current.url) URL.revokeObjectURL(current.url);
      emit({ status: "ready", meta: metaOf(record), url: nextUrl, error: "" });
    } catch (error) {
      emit({ ...current, status: "error", error: "读取本机背景失败：" + errorMessage(error) });
    } finally {
      loadPromise = null;
    }
  })();
  return loadPromise;
}

function inferMime(file: File): string {
  const declared = (file.type || "").toLowerCase().replace("image/jpg", "image/jpeg");
  if (IMAGE_TYPES.has(declared) || VIDEO_TYPES.has(declared)) return declared;
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  return EXTENSION_TYPES[extension] ?? "";
}

export type CustomWallpaperValidation =
  | { ok: true; kind: CustomWallpaperKind; mime: string }
  | { ok: false; error: string };

/** 文件选择后、写入 IndexedDB 前的本地校验：只看扩展名 / MIME 与大小，不发任何请求。 */
export function validateCustomWallpaperFile(file: File): CustomWallpaperValidation {
  const mime = inferMime(file);
  const kind: CustomWallpaperKind | null = IMAGE_TYPES.has(mime) ? "image" : VIDEO_TYPES.has(mime) ? "video" : null;
  if (!kind) {
    return { ok: false, error: "不支持这个文件。请选择 JPG、PNG、WebP、GIF、AVIF 图片，或 MP4、WebM 视频。" };
  }
  if (file.size <= 0) return { ok: false, error: "这个文件是空的，换一个试试。" };
  if (file.size > CUSTOM_WALLPAPER_MAX_BYTES) {
    return { ok: false, error: "文件超过 512 MB 上限，请换一个小一些的背景。" };
  }
  return { ok: true, kind, mime };
}

export function formatCustomWallpaperSize(size: number): string {
  if (size >= 1024 * 1024) return (size / 1024 / 1024).toFixed(size >= 10 * 1024 * 1024 ? 0 : 1) + " MB";
  if (size >= 1024) return Math.max(1, Math.round(size / 1024)) + " KB";
  return size + " B";
}

/** 上传并从本机库保存：成功立即切到 custom（不经过网络）。 */
export async function uploadCustomWallpaper(file: File): Promise<boolean> {
  const validation = validateCustomWallpaperFile(file);
  if (!validation.ok) {
    emit({ ...current, error: validation.error });
    return false;
  }
  const previous = current;
  emit({ ...current, status: "saving", error: "" });
  try {
    const record: StoredCustomWallpaper = {
      name: file.name || "自定义背景",
      kind: validation.kind,
      mime: validation.mime,
      size: file.size,
      createdAt: Date.now(),
      blob: file,
    };
    await writeRecord(record);
    const nextUrl = URL.createObjectURL(record.blob);
    if (current.url) URL.revokeObjectURL(current.url);
    emit({ status: "ready", meta: metaOf(record), url: nextUrl, error: "" });
    clearWallpaperRequestState();
    setState((prev) => ({
      settings: { ...prev.settings, wallpaperSource: "custom" },
      wallpaperPhoto: null,
    }));
    return true;
  } catch (error) {
    emit({ ...previous, status: previous.status === "ready" ? "ready" : "empty", error: "保存失败：" + errorMessage(error) });
    return false;
  }
}

/** 点「设为背景」：只改本机设置，不读写网络。 */
export function activateCustomWallpaper(): void {
  if (current.status !== "ready" || !current.meta) return;
  clearWallpaperRequestState();
  setState((prev) => ({
    settings: { ...prev.settings, wallpaperSource: "custom" },
    wallpaperPhoto: null,
  }));
}

/** 移除自定义背景：删掉本机 IndexedDB 文件并回退到当前选中的内置渐变。 */
export async function removeCustomWallpaper(): Promise<void> {
  try {
    await deleteRecord();
  } catch (error) {
    emit({ ...current, error: "移除失败：" + errorMessage(error) });
    return;
  }
  if (current.url) URL.revokeObjectURL(current.url);
  emit({ status: "empty", meta: null, url: null, error: "" });
  if (getSnapshot().settings.wallpaperSource === "custom") {
    clearWallpaperRequestState();
    setState((prev) => ({
      settings: { ...prev.settings, wallpaperSource: "builtin" },
      wallpaperPhoto: null,
    }));
  }
}
