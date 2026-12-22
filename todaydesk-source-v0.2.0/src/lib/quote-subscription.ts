/**
 * 每日一句的订阅状态：句子本身存在 AppState.quote 里（随备份与账号同步），
 * 这里的 loading / error 只是本次会话的临时状态。
 */
import { useSyncExternalStore } from "react";
import { dateKey } from "./dates";
import { getSnapshot, setState } from "./storage";
import {
  fetchQuote,
  getQuoteSource,
  pickBuiltinQuote,
  quoteErrorMessage,
  type QuoteSource,
  type QuoteSourceId,
} from "./quote-sources";

export type QuoteLoadState = {
  source: QuoteSourceId | null;
  loading: boolean;
  error: string;
};

let loadState: QuoteLoadState = { source: null, loading: false, error: "" };
const listeners = new Set<() => void>();

function setLoadState(next: QuoteLoadState): void {
  loadState = next;
  for (const listener of listeners) listener();
}

function subscribeLoad(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useQuoteLoadState(): QuoteLoadState {
  return useSyncExternalStore(subscribeLoad, () => loadState, () => loadState);
}

class PermissionError extends Error {
  constructor(readonly source: QuoteSource) {
    super("permission");
    this.name = "PermissionError";
  }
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
let inflight: { source: QuoteSourceId; fresh: boolean; seq: number; promise: Promise<boolean> } | null = null;

/**
 * 取一句并保存。同一个源、同一种请求正在路上时复用那次请求。
 * 返回是否成功；失败原因写入 loadState.error。
 */
export function loadQuote(
  source: QuoteSourceId,
  options: { fresh?: boolean; excludeText?: string } = {},
): Promise<boolean> {
  const fresh = options.fresh === true;
  if (inflight && inflight.source === source && (!fresh || inflight.fresh)) return inflight.promise;

  const seq = ++requestSeq;
  setLoadState({ source, loading: true, error: "" });
  let promise!: Promise<boolean>;
  promise = (async () => {
    try {
      const def = getQuoteSource(source);
      if (def?.origins?.length && !(await hasHostPermission(def.origins))) {
        throw new PermissionError(def);
      }
      const snapshot = getSnapshot();
      const previous = snapshot.quote;
      const quote = await fetchQuote(source, {
        fresh,
        excludeText: options.excludeText ?? (previous?.source === source ? previous.text : undefined),
        builtinLangs: snapshot.settings.builtinQuoteLangs,
        uiLanguage: snapshot.settings.language,
      });
      if (seq !== requestSeq || getSnapshot().settings.quoteSource !== source) {
        if (seq === requestSeq) setLoadState({ source: null, loading: false, error: "" });
        return false;
      }
      setState({ quote });
      setLoadState({ source, loading: false, error: "" });
      return true;
    } catch (error) {
      if (seq === requestSeq) {
        if (getSnapshot().settings.quoteSource === source) {
          setLoadState({
            source,
            loading: false,
              error:
                error instanceof PermissionError
                  ? `还没有获得「${error.source.name}」的站点访问许可：请打开设置，点一下「${error.source.name}」，并在 Chrome 弹窗里选择「允许」。`
                  : quoteErrorMessage(error),
          });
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

/**
 * 用户点选一张来源卡片：先申请该源的站点访问许可，再切换订阅并立即取一句。
 * 权限被拒绝时不改变当前订阅。
 */
export async function subscribeQuoteSource(source: QuoteSourceId): Promise<boolean> {
  if (source === "builtin") {
    setBuiltinQuote();
    return true;
  }
  const def = getQuoteSource(source);
  if (!def) return false;

  const intentSeq = ++requestSeq;
  setLoadState({ source, loading: true, error: "" });
  if (def.origins?.length) {
    const granted = await requestHostPermission(def.origins);
    // 等待授权期间用户又选了别的来源：放弃这次，交给更新的那次
    if (intentSeq !== requestSeq) return false;
    if (!granted) {
      setLoadState({
        source,
        loading: false,
        error: `未获得「${def.name}」的站点访问许可，每日一句没有切换。请再点一次，并在 Chrome 弹窗里选择「允许」。`,
      });
      return false;
    }
  }
  setState((prev) => ({
    settings: { ...prev.settings, quoteSource: source },
    quote: null,
  }));
  return loadQuote(source);
}

/** 取消正在进行的请求并清掉临时状态（不改变用户设置） */
export function clearQuoteRequestState(): void {
  requestSeq += 1;
  inflight = null;
  setLoadState({ source: null, loading: false, error: "" });
}

/** 回到完全离线的内置摘句，并立刻给出一句今天的话 */
export function setBuiltinQuote(): void {
  requestSeq += 1;
  inflight = null;
  setState((prev) => ({
    settings: { ...prev.settings, quoteSource: "builtin" },
    quote: pickBuiltinQuote(dateKey(), 0, undefined, prev.settings.builtinQuoteLangs),
  }));
  setLoadState({ source: "builtin", loading: false, error: "" });
}
