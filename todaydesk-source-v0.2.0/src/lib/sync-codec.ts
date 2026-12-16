// chrome.storage.sync 的分片编解码。纯函数，不依赖 DOM 与 React。
//
// 为什么要分片：这个存储单条上限 8 KB，而待办、日备注会按天累积，整份状态塞进一条
// 迟早溢出。这里把序列化后的 JSON 按字节切成多条，外加一条元数据：
//
//   todaydesk.state.v1     → { n: 分片数, u: 写入时间戳（毫秒）, r: 本次写入的令牌 }
//   todaydesk.state.v1.0   → "<令牌>:<JSON 片段>"
//   todaydesk.state.v1.1   → …
//
// 各条数据是独立同步的，可能先后到达。每片都带同一个令牌，凑不齐或令牌对不上就当作
// 尚未就绪（decodeSync 返回 null），等下一次变更事件再读，避免拼出半新半旧的 JSON。
import type { AppState } from "./types";

export type SyncMeta = { n: number; u: number; r: string };
/** 一份带写入时间戳的完整状态 */
export type SyncEnvelope = { u: number; state: AppState };

export const SYNC_META_KEY = "todaydesk.state.v1";
export const SYNC_CHUNK_PREFIX = `${SYNC_META_KEY}.`;
/** 单条数据的字节预算。API 上限是 8192，这里给令牌、引号和转义留出余量 */
export const SYNC_CHUNK_BUDGET = 7600;
/** API 的总量上限（QUOTA_BYTES）。超出后上传必然失败，提前判定可以省掉无意义的写入 */
export const SYNC_TOTAL_BYTES = 102400;

const encoder = new TextEncoder();

/** 一个字符经 JSON.stringify 转义后占的 UTF-8 字节数（不含两侧引号） */
function jsonByteLen(code: number): number {
  if (code === 0x22 || code === 0x5c) return 2; // " 与 \ 各自变成两字节的转义序列
  if (code < 0x20) {
    // \b \t \n \f \r 是两字节转义，其余控制字符写成 \u00xx 共 6 字节
    return code === 0x08 || code === 0x09 || code === 0x0a || code === 0x0c || code === 0x0d ? 2 : 6;
  }
  if (code < 0x80) return 1;
  if (code < 0x800) return 2;
  return code < 0x10000 ? 3 : 4;
}

/** 一条数据存进去后占用的字节数。API 按值的 JSON 序列化结果计量 */
export function syncItemBytes(value: unknown): number {
  return encoder.encode(JSON.stringify(value)).length;
}

export function syncChunkKey(index: number): string {
  return `${SYNC_CHUNK_PREFIX}${index}`;
}

/** 这条数据是否属于本模块（元数据或分片） */
export function isSyncKey(key: string): boolean {
  return key === SYNC_META_KEY || key.startsWith(SYNC_CHUNK_PREFIX);
}

export function encodeSync(envelope: SyncEnvelope): {
  meta: SyncMeta;
  items: Record<string, string>;
  /** 全部数据加起来的字节数，用于和总量上限比较 */
  bytes: number;
} {
  const { u, state } = envelope;
  // 令牌用来确认各片来自同一次写入：时间戳保证跨设备有序，随机后缀避免同一毫秒撞车
  const token = `${u.toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const head = `${token}:`;
  const json = JSON.stringify(state);
  const items: Record<string, string> = {};
  let text = "";
  let used = head.length; // 令牌全是 ASCII，一个字符一字节
  let index = 0;
  // 按码点迭代，不会把 emoji 这样的代理对从中间切开
  for (const char of json) {
    const cost = jsonByteLen(char.codePointAt(0)!);
    if (used + cost > SYNC_CHUNK_BUDGET) {
      items[syncChunkKey(index)] = head + text;
      index += 1;
      text = "";
      used = head.length;
    }
    text += char;
    used += cost;
  }
  items[syncChunkKey(index)] = head + text;

  const meta: SyncMeta = { n: index + 1, u, r: token };
  let bytes = syncItemBytes(meta);
  for (const item of Object.values(items)) bytes += syncItemBytes(item);
  return { meta, items, bytes };
}

/** 从账号存储读到的全部键值里还原状态；数据缺失或错位时返回 null */
export function decodeSync(items: Record<string, unknown>): SyncEnvelope | null {
  const meta = items[SYNC_META_KEY];
  if (!meta || typeof meta !== "object") return null;
  const { n, u, r } = meta as Partial<SyncMeta>;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return null;
  if (typeof u !== "number" || typeof r !== "string" || !r) return null;

  const head = `${r}:`;
  let json = "";
  for (let index = 0; index < n; index += 1) {
    const chunk = items[syncChunkKey(index)];
    // 分片还没到齐，或者属于另一次写入
    if (typeof chunk !== "string" || !chunk.startsWith(head)) return null;
    json += chunk.slice(head.length);
  }
  try {
    const state: unknown = JSON.parse(json);
    return state && typeof state === "object" ? { u, state: state as AppState } : null;
  } catch {
    return null;
  }
}
