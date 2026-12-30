/**
 * 快捷翻译：多免费接口自动容错。
 *
 * 这里用到的接口都无需账号、无需 API Key，并且允许浏览器跨域直连：
 * - Microsoft Edge 翻译：edge.microsoft.com 的匿名网页接口
 * - 火山翻译：translate.volcengine.com 的网页接口
 * - Google 翻译：translate.googleapis.com（gtx），失败时再试 clients5.google.com 的 Chrome 词典端点
 * - Yandex 翻译：translate.yandex.net 的匿名 srv=android 接口
 * - MyMemory：公开翻译记忆接口（匿名每天约 5000 字符，单次 ≤ 500 字节）
 * - Wikimedia MinT：translate.wmcloud.org 开源神经翻译（质量一般，只作最后备选）
 *
 * 调用方只关心原文、源语言和目标语言；选路、超时、冷却、缓存都在这个模块里完成。
 */
import { LANGUAGES } from "./i18n";

export type TranslateLangOption = { id: string; label: string };

/** 与界面语言一致的内置 8 种语言，任意两种之间都可以互转 */
export const CORE_TRANSLATE_LANGS: TranslateLangOption[] = LANGUAGES.map(({ id, label }) => ({ id, label }));

/** 可额外添加的语言：都至少被两个免费接口支持 */
export const EXTRA_TRANSLATE_LANGS: TranslateLangOption[] = [
  { id: "ru", label: "Русский" },
  { id: "pt", label: "Português" },
  { id: "it", label: "Italiano" },
  { id: "ar", label: "العربية" },
  { id: "th", label: "ไทย" },
  { id: "vi", label: "Tiếng Việt" },
  { id: "id", label: "Bahasa Indonesia" },
  { id: "nl", label: "Nederlands" },
  { id: "pl", label: "Polski" },
  { id: "tr", label: "Türkçe" },
  { id: "uk", label: "Українська" },
  { id: "hi", label: "हिन्दी" },
];

export const DEFAULT_TRANSLATE_FROM = "zh-CN";
export const DEFAULT_TRANSLATE_TO = "en";
/** 输入上限：满足单词、句子和短段落，也避免把免费接口打出限流 */
export const MAX_TRANSLATE_INPUT = 1200;

const CORE_IDS = new Set(CORE_TRANSLATE_LANGS.map((lang) => lang.id));
const EXTRA_IDS = new Set(EXTRA_TRANSLATE_LANGS.map((lang) => lang.id));
const EXTRA_BY_ID = new Map(EXTRA_TRANSLATE_LANGS.map((lang) => [lang.id, lang]));

export function isCoreTranslateLang(code: string): boolean {
  return CORE_IDS.has(code);
}

export function isCatalogExtraLang(code: string): boolean {
  return EXTRA_IDS.has(code);
}

/** 语言代码是否为内置语言或已添加的额外语言 */
export function isKnownTranslateLang(code: string, extraCodes: readonly string[]): boolean {
  return CORE_IDS.has(code) || (EXTRA_IDS.has(code) && extraCodes.includes(code));
}

/** 两种语言是否受支持：内置语言 + 已添加的额外语言 */
export function isSupportedTranslatePair(from: string, to: string, extraCodes: readonly string[]): boolean {
  return from !== to && isKnownTranslateLang(from, extraCodes) && isKnownTranslateLang(to, extraCodes);
}

/** 当前可选的语言列表：内置 8 种在前，用户添加的额外语言在后 */
export function translateLangOptions(extraCodes: readonly string[]): TranslateLangOption[] {
  const extras: TranslateLangOption[] = [];
  for (const code of extraCodes) {
    const option = EXTRA_BY_ID.get(code);
    if (option && !CORE_IDS.has(option.id)) extras.push(option);
  }
  return [...CORE_TRANSLATE_LANGS, ...extras];
}

export function translateLangLabel(code: string): string {
  return CORE_TRANSLATE_LANGS.find((lang) => lang.id === code)?.label ?? EXTRA_BY_ID.get(code)?.label ?? code;
}

export type TranslateProviderId = "edge" | "volcengine" | "google" | "yandex" | "mymemory" | "mint";

export type TranslateProviderInfo = { id: TranslateProviderId; name: string };

export type TranslateResult = {
  text: string;
  providerId: TranslateProviderId;
  providerName: string;
};

export class TranslationError extends Error {
  constructor(readonly code: "empty" | "same-language" | "offline" | "all-failed") {
    super(code);
    this.name = "TranslationError";
  }
}

type FailureKind = "timeout" | "network" | "http" | "rate" | "unsupported" | "empty";

class ProviderError extends Error {
  constructor(
    readonly providerId: TranslateProviderId,
    readonly kind: FailureKind,
    message: string = kind,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

const REQUEST_TIMEOUT_MS = 5000;
const OVERALL_BUDGET_MS = 12000;
const MAX_ATTEMPTS = 4;
const CACHE_LIMIT = 160;

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function aborted(): DOMException {
  return new DOMException("Aborted", "AbortError");
}

/**
 * 带超时的 fetch：外部取消直接抛 AbortError 交给上层忽略；
 * 自身超时、断网或非 2xx 统一转成 ProviderError，便于按错误类型冷却。
 */
async function request(
  providerId: TranslateProviderId,
  url: string,
  init: RequestInit,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<Response> {
  if (signal?.aborted) throw aborted();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, credentials: "omit", cache: "no-store" });
    if (!response.ok) {
      const status = response.status;
      if (status === 429 || status === 402) throw new ProviderError(providerId, "rate", `HTTP ${status}`, status);
      if (status === 400 || status === 404 || status === 501) {
        throw new ProviderError(providerId, "unsupported", `HTTP ${status}`, status);
      }
      throw new ProviderError(providerId, "http", `HTTP ${status}`, status);
    }
    return response;
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (signal?.aborted) throw aborted();
    if (controller.signal.aborted) throw new ProviderError(providerId, "timeout", "timeout");
    throw new ProviderError(providerId, "network", error instanceof Error ? error.message : "network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

async function readJson(providerId: TranslateProviderId, response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new ProviderError(providerId, "empty", "invalid json");
  }
}

function ensureText(providerId: TranslateProviderId, value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new ProviderError(providerId, "empty", "empty result");
  return text;
}

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (match, raw: string) => {
    const entity = raw.toLowerCase();
    if (entity === "amp") return "&";
    if (entity === "lt") return "<";
    if (entity === "gt") return ">";
    if (entity === "quot") return '"';
    if (entity === "apos") return "'";
    if (entity.startsWith("#")) {
      const point = entity.startsWith("#x") ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      if (Number.isInteger(point) && point >= 0 && point <= 0x10ffff) {
        try {
          return String.fromCodePoint(point);
        } catch {
          return match;
        }
      }
    }
    return match;
  });
}

function randomHexId(): string {
  if (typeof crypto !== "undefined") {
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID().replaceAll("-", "");
    if (typeof crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    }
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ===== 各接口的语言代码映射 =====

const EDGE_CODES: Record<string, string> = { "zh-CN": "zh-Hans", "zh-TW": "zh-Hant" };
const edgeCode = (code: string): string => EDGE_CODES[code] ?? code;

const VOLCENGINE_EXTRA = new Set(EXTRA_TRANSLATE_LANGS.map((lang) => lang.id).filter((id) => id !== "nl"));
const VOLCENGINE_SUPPORTED = new Set([...CORE_IDS, ...VOLCENGINE_EXTRA]);
const volcengineCode = (code: string): string => (code === "zh-CN" ? "zh" : code === "zh-TW" ? "zh-Hant" : code);

/** Yandex 只认真实语言代码 zh，不认 zh-CN / zh-TW；且无法指定繁体输出 */
const yandexCode = (code: string): string => (code === "zh-CN" || code === "zh-TW" ? "zh" : code);

const MINT_SUPPORTED = new Set(["zh-CN", "en", "ja", "ko", "fr", "de", "es"]);
const mintCode = (code: string): string => (code === "zh-CN" ? "zh" : code);

// ===== 各接口的请求实现 =====

async function edgeTranslate(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  const params = new URLSearchParams({ to: edgeCode(to), from: edgeCode(from), isEnterpriseClient: "false" });
  const response = await request(
    "edge",
    `https://edge.microsoft.com/translate/translatetext?${params}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify([text]) },
    signal,
    timeoutMs,
  );
  const data = await readJson("edge", response);
  const first = Array.isArray(data) ? (data[0] as { translations?: Array<{ text?: unknown }> } | undefined) : undefined;
  return ensureText("edge", first?.translations?.[0]?.text);
}

async function volcengineTranslate(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  const response = await request(
    "volcengine",
    "https://translate.volcengine.com/crx/translate/v1/",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source_language: volcengineCode(from), target_language: volcengineCode(to), text }),
    },
    signal,
    timeoutMs,
  );
  const data = (await readJson("volcengine", response)) as {
    base_resp?: { status_code?: unknown };
    translation?: unknown;
  } | null;
  if (data?.base_resp?.status_code !== 0) throw new ProviderError("volcengine", "http", "volcengine rejected");
  return ensureText("volcengine", data?.translation);
}

async function googleGtx(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  const params = new URLSearchParams({ client: "gtx", sl: from, tl: to, dt: "t", q: text });
  const response = await request(
    "google",
    `https://translate.googleapis.com/translate_a/single?${params}`,
    { method: "GET" },
    signal,
    timeoutMs,
  );
  const data = await readJson("google", response);
  const segments = Array.isArray(data) ? data[0] : null;
  const out = Array.isArray(segments)
    ? segments.map((segment) => (Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : "")).join("")
    : "";
  return ensureText("google", out);
}

async function googleDict(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  const params = new URLSearchParams({ client: "dict-chrome-ex", sl: from, tl: to });
  const response = await request(
    "google",
    `https://clients5.google.com/translate_a/t?${params}`,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: new URLSearchParams({ q: text }).toString(),
    },
    signal,
    timeoutMs,
  );
  const data = await readJson("google", response);
  const entry = Array.isArray(data) ? data[0] : data;
  const out = Array.isArray(entry) ? entry[0] : entry;
  return ensureText("google", out);
}

/** Google 两个端点：旧 gtx 被限流或拦掉时，换 Chrome 词典端点再试一次（超时则直接交给下一个接口） */
async function googleTranslate(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  try {
    return await googleGtx(text, from, to, signal, timeoutMs);
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error instanceof ProviderError && error.kind === "timeout") throw error;
    try {
      return await googleDict(text, from, to, signal, timeoutMs);
    } catch (second) {
      if (signal?.aborted) throw second;
      throw error;
    }
  }
}

async function yandexTranslate(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  const params = new URLSearchParams({
    id: `${randomHexId()}-0-0`,
    srv: "android",
    source_lang: yandexCode(from),
    target_lang: yandexCode(to),
    text,
  });
  const response = await request(
    "yandex",
    `https://translate.yandex.net/api/v1/tr.json/translate?${params}`,
    { method: "POST", headers: { "content-type": "application/json" }, body: "" },
    signal,
    timeoutMs,
  );
  const data = (await readJson("yandex", response)) as { code?: unknown; text?: unknown } | null;
  if (data?.code !== 200) throw new ProviderError("yandex", "http", "yandex rejected");
  const out = Array.isArray(data.text) ? data.text.filter((item): item is string => typeof item === "string").join("") : "";
  return ensureText("yandex", out);
}

async function myMemoryTranslate(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  const params = new URLSearchParams({ q: text, langpair: `${from}|${to}` });
  const response = await request(
    "mymemory",
    `https://api.mymemory.translated.net/get?${params}`,
    { method: "GET" },
    signal,
    timeoutMs,
  );
  const data = (await readJson("mymemory", response)) as {
    responseStatus?: unknown;
    responseDetails?: unknown;
    responseData?: { translatedText?: unknown };
  } | null;
  const status = Number(data?.responseStatus);
  if (status !== 200) {
    const detail = typeof data?.responseDetails === "string" ? data.responseDetails : "";
    throw new ProviderError(
      "mymemory",
      /quota|limit|available/i.test(detail) ? "rate" : "http",
      detail || "mymemory rejected",
      status,
    );
  }
  const raw = typeof data?.responseData?.translatedText === "string" ? data.responseData.translatedText : "";
  return ensureText("mymemory", decodeEntities(raw));
}

async function mintTranslate(text: string, from: string, to: string, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<string> {
  const response = await request(
    "mint",
    "https://translate.wmcloud.org/api/translate",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: text, source_language: mintCode(from), target_language: mintCode(to), format: "text" }),
    },
    signal,
    timeoutMs,
  );
  const data = (await readJson("mint", response)) as { translation?: unknown } | null;
  return ensureText("mint", data?.translation);
}

// ===== 接口目录：顺序即自动选路的优先级 =====

type Provider = {
  id: TranslateProviderId;
  name: string;
  supports: (from: string, to: string) => boolean;
  maxBytes?: number;
  maxCodepoints?: number;
  translate: (text: string, from: string, to: string, signal?: AbortSignal, timeoutMs?: number) => Promise<string>;
};

const PROVIDERS: Provider[] = [
  {
    id: "edge",
    name: "Microsoft Edge",
    supports: (from, to) =>
      (CORE_IDS.has(from) || EXTRA_IDS.has(from)) && (CORE_IDS.has(to) || EXTRA_IDS.has(to)),
    translate: edgeTranslate,
  },
  {
    id: "volcengine",
    name: "Volcengine",
    supports: (from, to) => VOLCENGINE_SUPPORTED.has(from) && VOLCENGINE_SUPPORTED.has(to),
    translate: volcengineTranslate,
  },
  {
    id: "google",
    name: "Google",
    supports: (from, to) =>
      (CORE_IDS.has(from) || EXTRA_IDS.has(from)) && (CORE_IDS.has(to) || EXTRA_IDS.has(to)),
    translate: googleTranslate,
  },
  {
    id: "yandex",
    name: "Yandex",
    supports: (from, to) => CORE_IDS.has(from) && CORE_IDS.has(to) && to !== "zh-TW",
    maxCodepoints: 1000,
    translate: yandexTranslate,
  },
  {
    id: "mymemory",
    name: "MyMemory",
    supports: (from, to) => CORE_IDS.has(from) && CORE_IDS.has(to),
    maxBytes: 450,
    translate: myMemoryTranslate,
  },
  {
    id: "mint",
    name: "Wikimedia MinT",
    supports: (from, to) => MINT_SUPPORTED.has(from) && MINT_SUPPORTED.has(to) && to !== "zh-CN",
    translate: mintTranslate,
  },
];

export const TRANSLATE_PROVIDERS: readonly TranslateProviderInfo[] = PROVIDERS.map(({ id, name }) => ({ id, name }));

// ===== 选路、冷却与缓存 =====

type ProviderHealth = { failures: number; cooldownUntil: number };
const health = new Map<TranslateProviderId, ProviderHealth>();
const pairBlockedUntil = new Map<string, number>();
const lastGoodByPair = new Map<string, TranslateProviderId>();
const cache = new Map<string, TranslateResult>();

const pairKey = (from: string, to: string): string => `${from}>${to}`;
const providerPairKey = (providerId: TranslateProviderId, from: string, to: string): string =>
  `${providerId}|${from}>${to}`;

function encodeBytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

function fitsProvider(provider: Provider, text: string): boolean {
  if (provider.maxBytes !== undefined && encodeBytes(text) > provider.maxBytes) return false;
  if (provider.maxCodepoints !== undefined && Array.from(text).length > provider.maxCodepoints) return false;
  return true;
}

function recordSuccess(providerId: TranslateProviderId, from: string, to: string): void {
  health.delete(providerId);
  pairBlockedUntil.delete(providerPairKey(providerId, from, to));
  lastGoodByPair.set(pairKey(from, to), providerId);
}

function recordFailure(providerId: TranslateProviderId, from: string, to: string, error: unknown): void {
  const kind = error instanceof ProviderError ? error.kind : "network";
  const status = error instanceof ProviderError ? error.status : undefined;
  if (kind === "unsupported") {
    // 语言方向不支持：只拉黑这一个接口的这一对语言，不影响同一接口的其他方向
    pairBlockedUntil.set(providerPairKey(providerId, from, to), Date.now() + 30 * 60_000);
    return;
  }
  const previous = health.get(providerId);
  const failures = (previous?.failures ?? 0) + 1;
  const baseCooldown = kind === "rate" || status === 403 || status === 429
    ? 5 * 60_000
    : Math.min(5 * 60_000, 15_000 * 2 ** (failures - 1));
  health.set(providerId, { failures, cooldownUntil: Date.now() + baseCooldown });
}

function pickCandidates(from: string, to: string, text: string, exclude: ReadonlySet<TranslateProviderId>): Provider[] {
  const now = Date.now();
  const pair = pairKey(from, to);
  const sticky = lastGoodByPair.get(pair);
  const eligible = PROVIDERS.filter((provider) => {
    if (exclude.has(provider.id)) return false;
    if (!provider.supports(from, to)) return false;
    if (!fitsProvider(provider, text)) return false;
    const blockedUntil = pairBlockedUntil.get(providerPairKey(provider.id, from, to));
    return !(blockedUntil && blockedUntil > now);
  });
  const ordered = [...eligible].sort((a, b) => {
    const aSticky = a.id === sticky ? 0 : 1;
    const bSticky = b.id === sticky ? 0 : 1;
    if (aSticky !== bSticky) return aSticky - bSticky;
    return PROVIDERS.indexOf(a) - PROVIDERS.indexOf(b);
  });
  const healthy = ordered.filter((provider) => (health.get(provider.id)?.cooldownUntil ?? 0) <= now);
  if (healthy.length > 0) return healthy;
  // 全部在冷却：挑最早解冻的一个再试一次，避免彻底卡死
  return [...ordered]
    .sort((a, b) => (health.get(a.id)?.cooldownUntil ?? 0) - (health.get(b.id)?.cooldownUntil ?? 0))
    .slice(0, 1);
}

function remember(key: string, result: TranslateResult): void {
  cache.set(key, result);
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

export type TranslateOptions = {
  signal?: AbortSignal;
  /** 跳过指定接口：用户点「换一个接口」时把刚用过的接口排除掉 */
  exclude?: readonly TranslateProviderId[];
};

/**
 * 按「上次成功的接口优先 → 接口优先级」依次尝试，失败自动冷却并换下一个。
 * 全部失败时抛 TranslationError("all-failed")；被外部 signal 取消时抛 AbortError。
 */
export async function translateText(
  text: string,
  from: string,
  to: string,
  options: TranslateOptions = {},
): Promise<TranslateResult> {
  const input = text.trim();
  if (!input) throw new TranslationError("empty");
  if (from === to) throw new TranslationError("same-language");
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new TranslationError("offline");

  const signal = options.signal;
  const exclude = new Set<TranslateProviderId>(options.exclude ?? []);
  const key = `${from}|${to}|${input}`;
  const cached = cache.get(key);
  if (cached && !exclude.has(cached.providerId)) return cached;

  const candidates = pickCandidates(from, to, input, exclude);
  if (candidates.length === 0) throw new TranslationError("all-failed");

  const deadline = Date.now() + OVERALL_BUDGET_MS;
  let attempts = 0;
  for (const provider of candidates) {
    if (signal?.aborted) throw aborted();
    if (attempts >= MAX_ATTEMPTS) break;
    const remaining = deadline - Date.now();
    if (remaining < 1200) break;
    attempts += 1;
    try {
      const translated = await provider.translate(input, from, to, signal, Math.min(REQUEST_TIMEOUT_MS, remaining));
      if (signal?.aborted) throw aborted();
      const result: TranslateResult = {
        text: translated,
        providerId: provider.id,
        providerName: provider.name,
      };
      recordSuccess(provider.id, from, to);
      remember(key, result);
      return result;
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw aborted();
      recordFailure(provider.id, from, to, error);
    }
  }
  throw new TranslationError("all-failed");
}
