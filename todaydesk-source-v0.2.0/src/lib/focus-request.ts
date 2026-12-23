// 跨组件的一次性专注启动请求：聚光灯的「开始 30 分钟」写入这里，FocusTimer 订阅后自行启动。
// 与 clock.ts 一样是模块级小仓库，避免为了一个按钮把计时器状态提到 NewTab 再层层透传。
import { useSyncExternalStore } from "react";

export type FocusRequest = { minutes: number; nonce: number };

let current: FocusRequest | null = null;
let seq = 0;
const listeners = new Set<(req: FocusRequest | null) => void>();

/** 请求专注计时器立刻以指定时长开始一段专注 */
export function requestFocus(minutes: number): void {
  seq += 1;
  current = { minutes: Math.max(1, Math.round(minutes)), nonce: seq };
  for (const listener of listeners) listener(current);
}

function subscribe(listener: (req: FocusRequest | null) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): FocusRequest | null {
  return current;
}

export function useFocusRequest(): FocusRequest | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
