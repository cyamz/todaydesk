// 顶部时钟区：大号时间 + 问候语 + 今日专注摘要。
// 秒级更新走全局共享时钟（lib/clock），本组件不自建 interval，避免多面板计时漂移。
import { useSyncExternalStore } from "react";
import { nowDate, subscribeClock } from "@/lib/clock";
import { dateKey, formatFullDate, greeting, pad2 } from "@/lib/dates";
import { useAppState } from "@/lib/storage";

export function ClockGreeting() {
  const now = useSyncExternalStore(subscribeClock, nowDate, nowDate);
  const { settings, focusLog } = useAppState();

  const name = settings.displayName.trim();
  const focusedToday = focusLog[dateKey(now)] ?? 0;

  return (
    <div className="td-rise flex flex-col gap-1">
      <h1 className="flex items-baseline gap-2 font-extralight leading-[0.9] tracking-tight text-foreground">
        <span style={{ fontSize: "clamp(3.5rem, 9vw, 7rem)" }}>
          {pad2(now.getHours())}:{pad2(now.getMinutes())}
        </span>
        <span className="text-base font-normal tabular-nums text-muted-foreground/70 sm:text-lg">
          {pad2(now.getSeconds())}
        </span>
      </h1>

      <p className="mt-1 text-lg text-foreground/85 sm:text-xl">
        {greeting(now.getHours())}
        {name ? `，${name}` : ""}
      </p>

      <p className="text-xs text-muted-foreground sm:text-sm">
        {formatFullDate(now)}
        <span className="mx-2 text-muted-foreground/45">·</span>
        {focusedToday > 0 ? `今日专注 ${focusedToday} 段` : "今天还没有专注记录"}
      </p>
    </div>
  );
}
