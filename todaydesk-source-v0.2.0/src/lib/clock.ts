// 全局共享秒级时钟：多个组件共用一个 interval，避免各自计时导致漂移。
let current: Date = new Date();
const listeners = new Set<(d: Date) => void>();
let timer: number | null = null;

function tick(): void {
  current = new Date();
  for (const listener of listeners) listener(current);
}

export function subscribeClock(listener: (d: Date) => void): () => void {
  if (listeners.size === 0) {
    timer = window.setInterval(tick, 1000);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

export function nowDate(): Date {
  return current;
}
