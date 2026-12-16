// 系统的「减少动态效果」偏好：开着时不播放视频背景，退回当前选中的内置渐变。
// 用 useSyncExternalStore 而不是 useEffect，首帧就能拿到正确值，视频不会先播一下再停。
import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(listener: () => void): () => void {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function getSnapshot(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.(QUERY).matches);
}

/** 系统是否要求减少动态效果；切换该偏好时触发重新渲染 */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
