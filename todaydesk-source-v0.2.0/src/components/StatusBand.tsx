// 状态带：页面上沿的一行底线校准 —— 宵禁倒计时、今日运动开关与连续天数、一条随机心法。
// 只读时钟与存储；运动打卡写入 habitLog，跨天由 useTodayKey 驱动。
import { useState, useSyncExternalStore } from "react";
import { Activity, Moon, Quote } from "lucide-react";
import { nowDate, subscribeClock } from "@/lib/clock";
import { useTodayKey } from "@/hooks/use-today";
import { setState, useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";
import { curfewState, habitStreak, pickCreed } from "@/lib/commander";

export function StatusBand() {
  const t = useT();
  const { settings, habitLog, principles, focusLog } = useAppState();
  const today = useTodayKey();
  const now = useSyncExternalStore(subscribeClock, nowDate, nowDate);
  // 每次打开新标签页随机换一条心法；原则内容变化时沿用同一种子，避免每敲一个字就跳
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000));

  const curfew = curfewState(now, settings.curfew);
  const exercised = habitLog[today] === true;
  const streak = habitStreak(habitLog, today);
  const focusToday = Number(focusLog?.[today] ?? 0);
  const creed = pickCreed(principles, seed);

  let curfewText = "";
  if (curfew.enabled) {
    if (curfew.active) {
      curfewText = t("已封盘");
    } else if (curfew.minutesLeft >= 60) {
      curfewText = t("距宵禁 {h} 小时 {m} 分", { h: Math.floor(curfew.minutesLeft / 60), m: curfew.minutesLeft % 60 });
    } else {
      curfewText = t("距宵禁 {m} 分钟", { m: curfew.minutesLeft });
    }
  }

  function toggleExercise(): void {
    setState((prev) => {
      const next = { ...prev.habitLog };
      if (next[today]) delete next[today];
      else next[today] = true;
      return { habitLog: next };
    });
  }

  // 默认心法文本走 t() 翻译；用户自写的句子没有对应词条，原样返回
  const creedText = creed ? t(creed.text) : "";
  const untouched = !exercised && focusToday === 0;

  return (
    <div className="td-inset flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl px-4 py-2 text-xs">
      {curfew.enabled ? (
        <span
          className={`flex items-center gap-1.5 tabular-nums ${
            curfew.active ? "rounded-full bg-primary/15 px-2 py-0.5 font-medium text-primary" : "text-muted-foreground"
          }`}
        >
          <Moon className="size-3.5" />
          {curfewText}
        </span>
      ) : null}

      <button
        type="button"
        role="switch"
        aria-checked={exercised}
        onClick={toggleExercise}
        aria-label={exercised ? t("取消今日运动打卡") : t("标记今日已运动")}
        className={`td-btn gap-1.5 px-2 py-0.5 text-xs ${
          exercised ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Activity className="size-3.5" />
        {exercised ? t("今日已运动") : t("今日未运动")}
      </button>

      {streak > 0 ? (
        <span className="tabular-nums text-muted-foreground">{t("连续 {n} 天", { n: streak })}</span>
      ) : null}

      {untouched ? (
        <span className="text-muted-foreground/75">
          {t("基础盘未稳：运动与 {n} 分钟主线都还没开始", { n: settings.focusStartMinutes })}
        </span>
      ) : null}

      {creed ? (
        <span className="ml-auto flex min-w-0 max-w-full items-center gap-1.5 text-muted-foreground">
          <Quote className="size-3.5 shrink-0" />
          <span className="truncate" title={creedText}>
            {creedText}
          </span>
        </span>
      ) : null}
    </div>
  );
}
