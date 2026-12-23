// 专注计时（番茄钟）+ 今日/近 7 天专注统计。
// 环形进度、控制按钮、时长选择与柱状图都是本组件内部紧耦合逻辑，全部内联在同一文件内实现。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward, Timer } from "lucide-react";
import { dateKey, dateOfKey, weekdayLabel } from "@/lib/dates";
import { translate, type Language } from "@/lib/i18n";
import { useLanguage, useT } from "@/hooks/use-i18n";
import { useTodayKey } from "@/hooks/use-today";
import { setState, useAppState, patchSettings } from "@/lib/storage";
import { useFocusRequest } from "@/lib/focus-request";

type Mode = "focus" | "break";

const FOCUS_OPTIONS = [15, 25, 30, 45, 60];
const BREAK_OPTIONS = [5, 10, 15];
const RING_SIZE = 168;
const STROKE_WIDTH = 6;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** 以时间戳为基准计算剩余秒数，避免后台标签页 setInterval 被节流导致漂移 */
function remainingFrom(startedAt: number, totalSeconds: number, elapsedCap?: number): number {
  const elapsed = Math.floor((Date.now() - startedAt) / 1000);
  return Math.max(elapsedCap ?? 0, totalSeconds - elapsed);
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function notifyDone(mode: Mode, lang: Language): void {
  // 只在权限已授予时发通知，绝不主动申请（商店审核对主动弹权限很敏感）
  if (typeof window === "undefined") return;
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(translate(lang, mode === "focus" ? "专注完成一段 🍅" : "休息结束"), {
      body: translate(lang, mode === "focus" ? "起来活动一下，喝口水吧。" : "回到状态，再来一段专注。"),
    });
  } catch {
    // 扩展页面在某些上下文可能禁用 Notification，静默降级即可
  }
}

function LengthRow({
  label,
  options,
  value,
  disabled,
  onPick,
}: {
  label: string;
  options: number[];
  value: number;
  disabled: boolean;
  onPick: (minutes: number) => void;
}) {
  const t = useT();
  return (
    <div className="flex items-center gap-2">
      <span className="w-8 shrink-0 text-[11px] text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => onPick(opt)}
              className={[
                "td-btn h-7 min-w-[38px] px-2 text-xs tabular-nums",
                active ? "bg-primary text-primary-foreground hover:bg-primary" : "td-inset text-muted-foreground hover:text-foreground",
                disabled ? "cursor-not-allowed opacity-45" : "",
              ].join(" ")}
            >
              {t("{n}分", { n: opt })}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function WeekBars({ focusLog, todayKey }: { focusLog: Record<string, number>; todayKey: string }) {
  const t = useT();
  const lang = useLanguage();
  const days = useMemo(() => {
    const out: { key: string; label: string; count: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = dateOfKey(todayKey);
      d.setDate(d.getDate() - i);
      const key = dateKey(d);
      out.push({
        key,
        label: weekdayLabel(d, lang).replace(/^[周週]/, ""),
        count: Number(focusLog?.[key] ?? 0),
      });
    }
    return out;
  }, [focusLog, todayKey, lang]);

  const max = days.reduce((acc, d) => Math.max(acc, d.count), 0);
  const hasData = max > 0;

  return (
    <div className="mt-4 border-t border-border/60 pt-4">
      <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{t("近 7 天")}</span>
        <span className="tabular-nums">{t("共 {n} 段", { n: days.reduce((s, d) => s + d.count, 0) })}</span>
      </div>
      {hasData ? (
        <div className="flex h-16 items-end gap-1.5">
          {days.map((d) => {
            const ratio = max > 0 ? d.count / max : 0;
            const height = d.count > 0 ? Math.max(10, Math.round(ratio * 100)) : 4;
            return (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-12 w-full items-end">
                  <div
                    title={t("{key} · {n} 段", { key: d.key, n: d.count })}
                    className="w-full rounded-full bg-primary/70 transition-[height] duration-500 ease-out"
                    style={{ height: `${(height / 100) * 48}px` }}
                  />
                </div>
                <span className={`text-[10px] ${d.count > 0 ? "text-foreground/70" : "text-muted-foreground/60"}`}>
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="py-3 text-center text-xs text-muted-foreground/80">{t("完成一段专注后这里会出现记录")}</p>
      )}
    </div>
  );
}

export function FocusTimer() {
  const t = useT();
  const lang = useLanguage();
  const state = useAppState();
  const settings = state.settings;
  const todayKey = useTodayKey();
  const todayCount = Number(state.focusLog?.[todayKey] ?? 0);

  const totalFor = useCallback(
    (mode: Mode) => (mode === "focus" ? settings.focusMinutes : settings.breakMinutes) * 60,
    [settings.focusMinutes, settings.breakMinutes],
  );

  const [mode, setMode] = useState<Mode>("focus");
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(() => settings.focusMinutes * 60);
  const anchorRef = useRef<number>(Date.now());

  const advance = useCallback(
    (counted: boolean) => {
      const finished = mode;
      const next: Mode = finished === "focus" ? "break" : "focus";
      // 写入放在 updater 之外：React StrictMode 会重复执行 setState 的 updater 函数，
      // 若把专注计数写在 setMode(prev => ...) 内部，一段专注会被记成两段。
      if (counted && finished === "focus") {
        const key = dateKey();
        setState((s) => ({ focusLog: { ...s.focusLog, [key]: Number(s.focusLog[key] ?? 0) + 1 } }));
      }
      anchorRef.current = Date.now();
      setMode(next);
      setRemaining((next === "focus" ? settings.focusMinutes : settings.breakMinutes) * 60);
      setRunning(false);
      // 手动跳过不算完成，不该弹「专注完成一段」
      if (counted) notifyDone(finished, lang);
    },
    [mode, settings.focusMinutes, settings.breakMinutes, lang],
  );

  // 每秒校准一次：用时间戳差值算剩余，后台节流也不会漂移
  useEffect(() => {
    if (!running) return undefined;
    const tick = () => {
      const left = remainingFrom(anchorRef.current, totalFor(mode));
      setRemaining(left);
      if (left <= 0) {
        setRunning(false);
        advance(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [running, mode, totalFor, advance]);

  // 聚光灯的「开始 30 分钟」：以请求的时长重置锚点并立即开始一段专注
  const focusReq = useFocusRequest();
  const handledReq = useRef(0);
  useEffect(() => {
    if (!focusReq || focusReq.nonce === handledReq.current) return;
    handledReq.current = focusReq.nonce;
    patchSettings({ focusMinutes: focusReq.minutes });
    anchorRef.current = Date.now();
    setMode("focus");
    setRemaining(focusReq.minutes * 60);
    setRunning(true);
  }, [focusReq]);

  // 主线专注时长可在设置里自选；若备份里是预设之外的值，也补进可选列表
  const focusOptions = useMemo(() => {
    const list = [...FOCUS_OPTIONS];
    if (!list.includes(settings.focusStartMinutes)) list.push(settings.focusStartMinutes);
    return list.sort((a, b) => a - b);
  }, [settings.focusStartMinutes]);

  const total = totalFor(mode);
  const progress = total > 0 ? Math.min(1, Math.max(0, remaining / total)) : 0;
  const dashOffset = CIRCUMFERENCE * (1 - progress);

  const toggleRun = () => {
    const next = !running;
    if (next) {
      // 继续：把当前 remaining 作为基准重建锚点
      anchorRef.current = Date.now() - (total - remaining) * 1000;
    }
    setRunning(next);
  };

  const reset = () => {
    setRunning(false);
    setRemaining(total);
    anchorRef.current = Date.now();
  };

  const pickLength = (kind: Mode, minutes: number) => {
    if (kind === "focus") patchSettings({ focusMinutes: minutes });
    else patchSettings({ breakMinutes: minutes });
    if (!running && kind === mode) {
      const next = minutes * 60;
      setRemaining(next);
      anchorRef.current = Date.now();
    }
  };

  return (
    <section className="td-panel td-rise p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <Timer className="size-4 text-muted-foreground" />
          {t("专注计时")}
        </h2>
        <span className="text-xs tabular-nums text-muted-foreground">{t("今日 {n} 段", { n: todayCount })}</span>
      </div>

      <div className="flex flex-col items-center">
        <div className="relative" style={{ width: RING_SIZE, height: RING_SIZE }}>
          <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} className="-rotate-90">
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE_WIDTH}
              className="stroke-muted"
            />
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              className="stroke-primary transition-[stroke-dashoffset] duration-1000 ease-linear"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-semibold tabular-nums tracking-tight">{formatClock(remaining)}</span>
            <span className="mt-1 text-xs text-muted-foreground">{mode === "focus" ? t("专注") : t("休息")}</span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleRun}
            aria-label={running ? t("暂停") : t("开始")}
            className="td-btn size-11 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {running ? <Pause className="size-5" /> : <Play className="size-5 translate-x-[1px]" />}
          </button>
          <button type="button" onClick={reset} aria-label={t("重置")} className="td-btn td-inset size-9 text-muted-foreground hover:text-foreground">
            <RotateCcw className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => advance(false)}
            aria-label={t("跳过本阶段")}
            className="td-btn td-inset size-9 text-muted-foreground hover:text-foreground"
          >
            <SkipForward className="size-4" />
          </button>
        </div>

        <div className="mt-4 flex w-full flex-col gap-2">
          <LengthRow
            label={t("专注")}
            options={focusOptions}
            value={settings.focusMinutes}
            disabled={running}
            onPick={(m) => pickLength("focus", m)}
          />
          <LengthRow
            label={t("休息")}
            options={BREAK_OPTIONS}
            value={settings.breakMinutes}
            disabled={running}
            onPick={(m) => pickLength("break", m)}
          />
        </div>
      </div>

      <WeekBars focusLog={state.focusLog} todayKey={todayKey} />
    </section>
  );
}
