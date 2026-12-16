// 全局共享的「今天」：跨过午夜时自动刷新。
// 各面板若在渲染时各算各的 dateKey()，只有状态变化才会重新计算，长开的标签页过了零点
// 仍停在昨天，新加的待办会被记到昨天的日期下。
import { useSyncExternalStore } from "react";
import { dateKey } from "@/lib/dates";

let today = dateKey();
const listeners = new Set<() => void>();
let timer: number | undefined;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) schedule();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };
}

/** 定时到下一个本地零点稍后一秒。电脑休眠跨天时定时器会晚触发，但到点后按实际时间重算，结果仍是对的 */
function schedule(): void {
  const now = new Date();
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  timer = window.setTimeout(() => {
    timer = undefined;
    today = dateKey();
    for (const listener of listeners) listener();
    if (listeners.size > 0) schedule();
  }, nextMidnight.getTime() - now.getTime());
}

function getToday(): string {
  return today;
}

/** 当前日期键（YYYY-MM-DD），跨天时触发重新渲染 */
export function useTodayKey(): string {
  return useSyncExternalStore(subscribe, getToday, getToday);
}
