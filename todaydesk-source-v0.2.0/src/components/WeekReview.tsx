// 每周总结清单：以周一为起点的周视图，汇总完成率、专注段数、最忙一天与每日备注。
// 只读展示 + 就地编辑备注，新增待办由 TodoPanel / CalendarPanel 负责。
// 数据读写全部走 @/lib/storage 单一数据源，本文件不接收任何 props。
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ClipboardCopy, Pencil } from "lucide-react";
import { dateKey, dateOfKey, weekdayLabel } from "@/lib/dates";
import { buildTodoCsv } from "@/lib/csv-export";
import { dayMetaOfKey } from "@/lib/holidays";
import { useTodayKey } from "@/hooks/use-today";
import { useLanguage, useT } from "@/hooks/use-i18n";
import { setState, useAppState } from "@/lib/storage";

/** ISO 风格周序号：该年包含周四的那一周为第 1 周 */
function isoWeekNumber(d: Date): number {
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayNr = (target.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const firstDayNr = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstDayNr + 3);
  return 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}

/** 取 offset 周的周一（offset=0 本周，-1 上周；正数表示未来周，界面禁止） */
function mondayOf(offset: number, now: Date): Date {
  const idx = (now.getDay() + 6) % 7;
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() - idx, 12, 0, 0, 0);
  base.setDate(base.getDate() + offset * 7);
  return base;
}

function monthDay(d: Date): string {
  return `${`${d.getMonth() + 1}`.padStart(2, "0")}.${`${d.getDate()}`.padStart(2, "0")}`;
}

type DayRow = {
  key: string;
  date: Date;
  label: string;
  weekday: string;
  badge: string;
  badgeTone: "rest" | "work" | "none";
  total: number;
  done: number;
  focus: number;
  note: string;
  isToday: boolean;
  isPast: boolean;
};

export function WeekReview() {
  const t = useT();
  const lang = useLanguage();
  const state = useAppState();
  const { todos, focusLog, dayNotes } = state;
  const showTimer = state.settings.showTimer;
  const notes = dayNotes && typeof dayNotes === "object" ? dayNotes : {};
  const allTodos = todos?.length ? todos : [];

  const [weekOffset, setWeekOffset] = useState(0);
  const [copied, setCopied] = useState(false);
  const [fallbackText, setFallbackText] = useState("");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const noteInputRef = useRef<HTMLInputElement>(null);

  const todayKey = useTodayKey();
  const weekStart = useMemo(() => mondayOf(weekOffset, dateOfKey(todayKey)), [weekOffset, todayKey]);
  const weekEnd = useMemo(() => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6, 12), [weekStart]);

  const rows: DayRow[] = useMemo(() => {
    const list: DayRow[] = [];
    for (let i = 0; i < 7; i += 1) {
      const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i, 12, 0, 0, 0);
      const key = dateKey(date);
      const meta = dayMetaOfKey(key);
      const dayTodos = allTodos.filter((t) => t.day === key);
      let badge = "";
      let badgeTone: DayRow["badgeTone"] = "none";
      if (meta.holiday) {
        badge = t("{holiday}·休", { holiday: t(meta.holiday) });
        badgeTone = "rest";
      } else if (meta.festival) {
        badge = t(meta.festival);
        badgeTone = meta.rest ? "rest" : "none";
      } else if (meta.workday) {
        badge = t("调休上班");
        badgeTone = "work";
      } else if (meta.rest) {
        badge = t("休息");
        badgeTone = "rest";
      }
      list.push({
        key,
        date,
        label: monthDay(date),
        weekday: weekdayLabel(date, lang),
        badge,
        badgeTone,
        total: dayTodos.length,
        done: dayTodos.filter((t) => t.done).length,
        focus: Number(focusLog?.[key] ?? 0),
        note: notes[key] ?? "",
        isToday: key === todayKey,
        isPast: key < todayKey,
      });
    }
    return list;
  }, [allTodos, focusLog, notes, todayKey, weekStart, lang, t]);

  const totalDone = rows.reduce((sum, r) => sum + r.done, 0);
  const totalAll = rows.reduce((sum, r) => sum + r.total, 0);
  const totalFocus = rows.reduce((sum, r) => sum + r.focus, 0);
  const rate = totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0;
  const hasAnyData = totalAll > 0 || totalFocus > 0 || rows.some((r) => r.note);

  // 最忙一天：完成条数最多者，并列取更早的日期
  const busiest = rows.reduce<{ row: DayRow | null }>((acc, row) => {
    if (row.done === 0) return acc;
    if (!acc.row || row.done > acc.row.done) return { row };
    return acc;
  }, { row: null }).row;

  function startEdit(row: DayRow): void {
    setEditingKey(row.key);
    setDraftNote(row.note);
    window.setTimeout(() => noteInputRef.current?.focus(), 0);
  }

  function saveNote(key: string): void {
    const text = draftNote.trim();
    setState((prev) => {
      const next = { ...prev.dayNotes };
      if (text) next[key] = text;
      else delete next[key];
      return { dayNotes: next };
    });
    setEditingKey(null);
    setDraftNote("");
  }

  function buildCsv(): string {
    const days = rows.map((row) => ({
      date: row.date,
      todos: allTodos
        .filter((t) => t.day === row.key)
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((t) => ({ text: t.text, done: t.done })),
      note: row.note,
    }));
    return buildTodoCsv(days, lang);
  }

  async function copyCsv(): Promise<void> {
    const text = buildCsv();
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setFallbackText("");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // 降级：给出可选中复制的 CSV 文本域
      setFallbackText(text);
    }
  }

  const canGoPrev = true;
  const canGoNext = weekOffset < 0;

  return (
    <section className="td-panel td-rise flex flex-col p-5">
      <header className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium tracking-wide text-foreground">
          <Check className="size-4 text-muted-foreground" />
          {t("每周总结")}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={t("上一周")}
            disabled={!canGoPrev}
            onClick={() => setWeekOffset((v) => v - 1)}
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground disabled:opacity-35"
          >
            <ArrowLeft className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={t("下一周")}
            disabled={!canGoNext}
            onClick={() => setWeekOffset((v) => (v < 0 ? v + 1 : v))}
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground disabled:opacity-35"
          >
            <ArrowRight className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            aria-label={t("回到本周")}
            className={`td-btn td-inset h-7 px-2 text-[11px] ${weekOffset === 0 ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t("本周")}
          </button>
        </div>
      </header>

      <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">
        {monthDay(weekStart)} - {monthDay(weekEnd)} · {t("第 {n} 周", { n: isoWeekNumber(weekStart) })}
        {weekOffset !== 0 ? <span className="ml-2 text-foreground/60">{t("回看历史周")}</span> : null}
      </p>

      {/* 汇总卡 */}
      <div className="td-inset mt-3 rounded-2xl p-3.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs text-muted-foreground">{t("本周完成率")}</span>
          <span className="text-lg font-semibold tabular-nums text-foreground">{rate}%</span>
        </div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted/70">
          <div
            className="h-full rounded-full bg-primary/80 transition-[width] duration-700 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, rate))}%` }}
          />
        </div>
        <dl className={`mt-3 grid ${showTimer ? "grid-cols-3" : "grid-cols-2"} gap-2 text-center`}>
          <div className="flex flex-col gap-0.5">
            <dt className="text-[11px] text-muted-foreground">{t("完成条数")}</dt>
            <dd className="text-sm tabular-nums text-foreground">
              {totalDone}
              <span className="text-muted-foreground">/{totalAll}</span>
            </dd>
          </div>
          {showTimer ? (
            <div className="flex flex-col gap-0.5">
              <dt className="text-[11px] text-muted-foreground">{t("专注段数")}</dt>
              <dd className="text-sm tabular-nums text-foreground">{totalFocus}</dd>
            </div>
          ) : null}
          <div className="flex flex-col gap-0.5">
            <dt className="text-[11px] text-muted-foreground">{t("最忙一天")}</dt>
            <dd className="truncate text-sm tabular-nums text-foreground">{busiest ? busiest.label : "—"}</dd>
          </div>
        </dl>
        {!hasAnyData ? <p className="mt-2 text-[11px] text-muted-foreground">{t("本周还没有记录")}</p> : null}
      </div>

      {/* 每日行；ul 四周留出内边距：今天的 ring 画在盒子外侧，不留白会被滚动容器裁掉（周一裁上边、周日裁下边） */}
      {hasAnyData ? (
        <ul className="td-scroll mt-3 flex max-h-[30vh] flex-col gap-1.5 overflow-y-auto p-1">
          {rows.map((row) => (
            <li
              key={row.key}
              className={`td-inset flex flex-col gap-1.5 rounded-xl px-3 py-2 transition-colors ${
                row.isToday ? "ring-1 ring-primary/45" : ""
              }`}
            >
              <div className="flex items-center gap-2 text-xs">
                <span className={`tabular-nums ${row.isToday ? "font-semibold text-foreground" : "text-foreground/80"}`}>
                  {row.label}
                </span>
                <span className="shrink-0 text-muted-foreground">{row.weekday.replace(/^[周週]/, "")}</span>
                {row.badge ? (
                  <span
                    className={`shrink-0 truncate rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                      row.badgeTone === "rest"
                        ? "bg-emerald-500/12 text-emerald-400"
                        : row.badgeTone === "work"
                          ? "bg-amber-500/15 text-amber-300"
                          : "text-muted-foreground"
                    }`}
                  >
                    {row.badge}
                  </span>
                ) : null}
                <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">
                  {t("完成 {done}/{total}", { done: row.done, total: row.total })}
                  {showTimer && row.focus > 0 ? t(" · 专注 {n}", { n: row.focus }) : ""}
                </span>
              </div>

              {editingKey === row.key ? (
                <input
                  ref={noteInputRef}
                  value={draftNote}
                  maxLength={60}
                  aria-label={t("编辑 {label} 的备注", { label: row.label })}
                  placeholder={t("一句话记下这天发生了什么")}
                  onChange={(event) => setDraftNote(event.target.value)}
                  onKeyDown={(event) => {
                    // 输入法组字时的回车是在选字，不能当成提交
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Enter") {
                      event.preventDefault();
                      saveNote(row.key);
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setEditingKey(null);
                      setDraftNote("");
                    }
                  }}
                  onBlur={() => saveNote(row.key)}
                  className="td-input td-inset rounded-lg px-2 py-1 text-xs"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => startEdit(row)}
                  aria-label={t("编辑 {label} 的备注", { label: row.label })}
                  className="group/note flex items-start gap-1.5 text-left"
                >
                  <span className={`flex-1 text-[11px] leading-relaxed ${row.note ? "text-foreground/75" : "text-muted-foreground/60"}`}>
                    {row.note || t("添加备注")}
                  </span>
                  <Pencil className="size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/note:opacity-100" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-border/70 py-6 text-center text-xs leading-relaxed text-muted-foreground">
          {t("这一周还是空的。")}
          <br />
          {t("在「今日待办」里记几件事，或让日历帮你安排某一天。")}
        </p>
      )}

      {/* 复制小结 */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => void copyCsv()}
          className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          {copied ? <Check className="size-3.5" /> : <ClipboardCopy className="size-3.5" />}
          {copied ? t("已复制 CSV") : t("复制本周 CSV")}
        </button>
      </div>

      {fallbackText ? (
        <textarea
          readOnly
          value={fallbackText}
          aria-label={t("本周 CSV 文本，可手动复制")}
          onFocus={(event) => event.currentTarget.select()}
          className="td-scroll mt-2 h-32 w-full resize-none rounded-xl border border-border/70 bg-background/60 p-2.5 font-mono text-[11px] leading-relaxed text-foreground/80 outline-none focus:border-ring/60"
        />
      ) : null}
    </section>
  );
}
