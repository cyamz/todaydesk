// Google 账号默认称呼：未填写称呼时用于问候语，并作为设置里的占位提示。
// chrome.identity.getProfileUserInfo 只返回邮箱和账号 id，拿不到姓名，
// 所以取邮箱 @ 前面的部分作为账号名；未登录、无权限或主站预览环境下返回空串。
import { useSyncExternalStore } from "react";

let accountName = "";
let loaded = false;
let loading = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function load(): void {
  if (loaded || loading) return;
  const identity = typeof chrome !== "undefined" ? chrome.identity : undefined;
  if (!identity?.getProfileUserInfo) {
    loaded = true;
    return;
  }
  loading = true;
  const finish = (email: string) => {
    loading = false;
    loaded = true;
    accountName = email.split("@")[0]?.trim() ?? "";
    notify();
  };
  try {
    identity.getProfileUserInfo({ accountStatus: "ANY" }, (info) => finish(info?.email ?? ""));
  } catch {
    finish("");
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  load();
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): string {
  return accountName;
}

/** 当前 Chrome 登录的 Google 账号名；拿不到时为空串 */
export function useGoogleAccountName(): string {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
