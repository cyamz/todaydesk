// 日历面板：月视图 + 节假日/农历标注 + 选中日（含历史与未来日期）编辑区。
// DayCell、DayEditor、DayTodoRow 与本容器共享选中态和写入回调，属紧耦合父子组件，全部内联在本文件。
// 数据读写只用 @/lib/storage 的 useAppState / setState，不通过 props 传业务数据。
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Download, Minus, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { dateKey, dateOfKey, formatFullDate, pad2 } from "@/lib/dates";
import { buildTodoCsv, downloadCsv } from "@/lib/csv-export";
import { dayMeta } from "@/lib/holidays";
import { lunarLabel, solarTerm } from "@/lib/lunar";
import { useTodayKey } from "@/hooks/use-today";
import { useLanguage, useT } from "@/hooks/use-i18n";
import { createId, setState, useAppState } from "@/lib/storage";
import type { TodoItem } from "@/lib/types";

const WEEK_HEADERS = ["一", "二", "三", "四", "五", "六", "日"];

type Cell = { date: Date; key: string; inMonth: boolean };

/** 生成 6×7 网格：周一为起点，前后补白保证整月落在固定行内 */
function buildMonth(year: number, month: number): Cell[] {
  const first = new Date(year, month, 1, 12, 0, 0, 0);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset, 12, 0, 0, 0);
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12, 0, 0, 0);
    return { date, key: dateKey(date), inMonth: date.getMonth() === month };
  });
}

function shiftMonth(anchor: Date, delta: number): { year: number; month: number } {
  const d = new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1, 12, 0, 0, 0);
  return { year: d.getFullYear(), month: d.getMonth() };
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

type DayCellProps = {
  cell: Cell;
  todayKey: string;
  selectedKey: string;
  todoCount: number;
  onSelect: (key: string) => void;
};

function DayCell({ cell, todayKey, selectedKey, todoCount, onSelect }: DayCellProps) {
  const t = useT();
  const lang = useLanguage();
  const { date, key, inMonth } = cell;
  const meta = dayMeta(date);
  const term = solarTerm(date);
  const rawLabel = meta.holiday ?? meta.festival ?? term ?? "";
  const label = rawLabel ? t(rawLabel) : "";
  // 节气与节日用不同颜色区分，只有节气时用青绿色
  const isTermOnly = !meta.holiday && !meta.festival && !!term;
  const lunar = lunarLabel(date, lang);
  const isToday = key === todayKey;
  const isSelected = key === selectedKey;
  const dateText = formatFullDate(date, lang);
  const dateWithLabel = label ? t("{date}，{name}", { date: dateText, name: label }) : dateText;
  const ariaLabel = meta.rest
    ? t("{date}，休息", { date: dateWithLabel })
    : meta.workday
      ? t("{date}，调休上班", { date: dateWithLabel })
      : dateWithLabel;

  // 补白格不可选，避免误改上下月数据
  if (!inMonth) {
    return (
      <div
        aria-hidden
        className="flex h-[52px] flex-col items-center justify-start gap-0.5 rounded-lg px-1 pt-1 text-muted-foreground/30"
      >
        <span className="text-xs tabular-nums">{pad2(date.getDate())}</span>
        <span className="line-clamp-1 w-full text-center text-[9px] leading-tight">{label || lunar}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(key)}
      aria-label={ariaLabel}
      aria-pressed={isSelected}
      className={[
        "relative flex h-[52px] flex-col items-center justify-start gap-0.5 rounded-lg px-1 pt-1 text-left transition-colors duration-150",
        isSelected
          ? "bg-primary text-primary-foreground"
          : "hover:bg-muted/70 focus-visible:bg-muted/70",
        isToday && !isSelected ? "ring-1 ring-inset ring-primary/70" : "",
      ].join(" ")}
    >
      {/* 休 / 班角标 */}
      {meta.rest || meta.workday ? (
        <span
          className={[
            "absolute right-0.5 top-0.5 rounded px-1 text-[9px] font-medium leading-[13px]",
            isSelected
              ? "bg-primary-foreground/20 text-primary-foreground"
              : meta.rest
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-orange-500/15 text-orange-400",
          ].join(" ")}
        >
          {meta.rest ? t("休") : t("班")}
        </span>
      ) : null}

      <span
        className={[
          "text-xs tabular-nums leading-none",
          isSelected
            ? "font-semibold text-primary-foreground"
            : isToday
              ? "font-semibold text-foreground"
              : meta.rest
                ? "text-muted-foreground"
                : "text-foreground/85",
        ].join(" ")}
      >
        {pad2(date.getDate())}
      </span>

      <span
        className={[
          "line-clamp-1 w-full text-center text-[9px] leading-tight",
          isSelected
            ? "text-primary-foreground/85"
            : isTermOnly
              ? "font-medium text-emerald-400/90"
              : label
                ? "font-medium text-rose-400/90"
                : "text-muted-foreground/75",
        ].join(" ")}
      >
        {label || lunar}
      </span>

      {/* 待办标记：数量越多点越宽，超过 3 条显示数字 */}
      {todoCount > 0 ? (
        isSelected ? (
          <span className="absolute bottom-0.5 rounded-full bg-primary-foreground/25 px-1 text-[9px] tabular-nums leading-[11px] text-primary-foreground">
            {todoCount}
          </span>
        ) : (
          <span
            aria-hidden
            className="absolute bottom-1 h-1 rounded-full bg-primary/70 transition-[width] duration-200"
            style={{ width: `${Math.min(4, todoCount) * 4}px` }}
          />
        )
      ) : null}
    </button>
  );
}

type DayTodoRowProps = {
  todo: TodoItem;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, text: string) => void;
};

function DayTodoRow({ todo, onToggle, onRemove, onRename }: DayTodoRowProps) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(todo.text);

  function startEdit(): void {
    setDraft(todo.text);
    setEditing(true);
  }

  function commit(): void {
    const text = draft.trim();
    if (text && text !== todo.text) onRename(todo.id, text);
    else setDraft(todo.text);
    setEditing(false);
  }

  return (
    <li className="td-inset group flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors duration-150 hover:border-border">
      <button
        type="button"
        onClick={() => onToggle(todo.id)}
        aria-label={
          todo.done
            ? t("把「{text}」标记为未完成", { text: todo.text })
            : t("完成「{text}」", { text: todo.text })
        }
        aria-pressed={todo.done}
        className={[
          "flex size-[17px] shrink-0 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          todo.done
            ? "border-transparent bg-primary text-primary-foreground"
            : "border-muted-foreground/45 text-transparent hover:border-foreground/60",
        ].join(" ")}
      >
        <Check className={`size-3 stroke-[3] ${todo.done ? "opacity-100" : "opacity-0"}`} />
      </button>

      {editing ? (
        <input
          autoFocus
          value={draft}
          maxLength={140}
          aria-label={t("编辑待办内容")}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            // 输入法组字时的回车是在选字，不能当成提交
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              setDraft(todo.text);
              setEditing(false);
            }
          }}
          className="td-input flex-1 rounded-md border border-border/70 bg-background/50 px-2 py-0.5 text-sm focus:border-ring/60"
        />
      ) : (
        <span
          onDoubleClick={startEdit}
          title={t("双击编辑")}
          className={[
            "flex-1 break-words text-sm leading-snug transition-colors duration-200",
            todo.done ? "text-muted-foreground/60 line-through decoration-muted-foreground/40" : "text-foreground",
          ].join(" ")}
        >
          {todo.text}
        </span>
      )}

      {!editing ? (
        <button
          type="button"
          onClick={startEdit}
          aria-label={t("编辑「{text}」", { text: todo.text })}
          className="td-btn size-6 shrink-0 text-muted-foreground opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-foreground"
        >
          <Pencil className="size-3" />
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => onRemove(todo.id)}
        aria-label={t("删除「{text}」", { text: todo.text })}
        className="td-btn size-6 shrink-0 text-muted-foreground opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-destructive"
      >
        <X className="size-3.5" />
      </button>
    </li>
  );
}

export function CalendarPanel() {
  const { todos, dayNotes, focusLog, settings } = useAppState();
  const t = useT();
  const lang = useLanguage();
  // 「今天」跨午夜会变，不能在挂载时算一次就用到底
  const todayKey = useTodayKey();
  const today = useMemo(() => dateOfKey(todayKey), [todayKey]);

  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedKey, setSelectedKey] = useState(todayKey);
  // 初值直接取当天的备注。留空的话，一打开页面点一下输入框再点走，会把已有备注当成空值删掉
  const [noteDraft, setNoteDraft] = useState(() => dayNotes?.[todayKey] ?? "");
  const [todoDraft, setTodoDraft] = useState("");
  const noteRef = useRef<HTMLInputElement>(null);

  const cells = useMemo(() => buildMonth(view.year, view.month), [view]);

  /** 日期键 → 当日待办数，供网格打点 */
  const countByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const todo of todos ?? []) map.set(todo.day, (map.get(todo.day) ?? 0) + 1);
    return map;
  }, [todos]);

  const selectedDate = useMemo(() => new Date(`${selectedKey}T12:00:00`), [selectedKey]);
  const selectedMeta = dayMeta(selectedDate);
  const selectedTodos = useMemo(
    () =>
      (todos ?? [])
        .filter((t) => t.day === selectedKey)
        .sort((a, b) => {
          if (a.done !== b.done) return a.done ? 1 : -1;
          return a.done ? (b.doneAt ?? 0) - (a.doneAt ?? 0) : a.createdAt - b.createdAt;
        }),
    [todos, selectedKey],
  );
  const selectedFocus = Number(focusLog?.[selectedKey] ?? 0);
  const isEditingOtherDay = selectedKey !== todayKey;

  // 别处（每周总结、其他标签页、账号同步）改了这天的备注时跟上；正在输入时不打扰
  useEffect(() => {
    if (noteRef.current !== document.activeElement) setNoteDraft(dayNotes?.[selectedKey] ?? "");
  }, [dayNotes, selectedKey]);

  /** 切换选中日。输入到一半的待办不清空，切到哪天就记到哪天；备注草稿由上面的 effect 跟随 */
  function selectDay(key: string): void {
    setSelectedKey(key);
  }

  function gotoToday(): void {
    setView({ year: today.getFullYear(), month: today.getMonth() });
    selectDay(todayKey);
  }

  function moveMonth(delta: number): void {
    setView((prev) => shiftMonth(new Date(prev.year, prev.month, 1, 12), delta));
  }

  /** 备注为空时删除该 key，避免留下空字符串脏数据 */
  function saveNote(value: string): void {
    const text = value.trim().slice(0, 60);
    setState((prev) => {
      const next = { ...prev.dayNotes };
      if (text) next[selectedKey] = text;
      else delete next[selectedKey];
      return { dayNotes: next };
    });
  }

  /** 没改就不写，避免把别处刚同步过来的备注用旧草稿盖掉 */
  function commitNote(): void {
    if (noteDraft !== (dayNotes?.[selectedKey] ?? "")) saveNote(noteDraft);
  }

  function addTodo(): void {
    const text = todoDraft.trim();
    if (!text) return;
    setState((prev) => ({
      todos: [...prev.todos, { id: createId(), text, done: false, day: selectedKey, createdAt: Date.now(), doneAt: null }],
    }));
    setTodoDraft("");
  }

  function toggleTodo(id: string): void {
    setState((prev) => ({
      todos: prev.todos.map((t) =>
        t.id === id ? { ...t, done: !t.done, doneAt: !t.done ? Date.now() : null } : t,
      ),
    }));
  }

  function removeTodo(id: string): void {
    setState((prev) => ({ todos: prev.todos.filter((t) => t.id !== id) }));
  }

  function renameTodo(id: string, text: string): void {
    setState((prev) => ({ todos: prev.todos.map((t) => (t.id === id ? { ...t, text } : t)) }));
  }

  /** 手动校正选中日的专注段数：历史日期没开番茄钟也能补记，减到 0 时删除该键 */
  function adjustFocus(delta: number): void {
    setState((prev) => {
      const next = Math.max(0, Number(prev.focusLog?.[selectedKey] ?? 0) + delta);
      const log = { ...prev.focusLog };
      if (next === 0) delete log[selectedKey];
      else log[selectedKey] = next;
      return { focusLog: log };
    });
  }

  /** 导出给定日期范围的 CSV：只保留有待办或备注的日子，每个待办一行 */
  function exportCsv(days: Date[], filename: string, label: string): void {
    const payload = days
      .map((date) => {
        const key = dateKey(date);
        const dayTodos = (todos ?? [])
          .filter((t) => t.day === key)
          .sort((a, b) => a.createdAt - b.createdAt)
          .map((t) => ({ text: t.text, done: t.done }));
        return { date, todos: dayTodos, note: dayNotes?.[key] ?? "" };
      })
      .filter((day) => day.todos.length > 0 || day.note.trim());
    downloadCsv(filename, buildTodoCsv(payload, lang));
    toast.success(t("已导出{label} CSV（{count} 天）", { label, count: payload.length }));
  }

  function exportMonthCsv(): void {
    const monthDays = new Date(view.year, view.month + 1, 0).getDate();
    const days = Array.from(
      { length: monthDays },
      (_, i) => new Date(view.year, view.month, i + 1, 12, 0, 0, 0),
    );
    exportCsv(
      days,
      `todaydesk-${view.year}-${pad2(view.month + 1)}.csv`,
      t("{year} 年 {month} 月", { year: view.year, month: view.month + 1 }),
    );
  }

  function exportYearCsv(): void {
    const days: Date[] = [];
    for (let d = new Date(view.year, 0, 1, 12, 0, 0, 0); d.getFullYear() === view.year; ) {
      days.push(d);
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12, 0, 0, 0);
    }
    exportCsv(days, `todaydesk-${view.year}.csv`, t("{year} 年", { year: view.year }));
  }

  const holidayName = selectedMeta.holiday ?? "";
  const festivalName = selectedMeta.festival ?? "";
  const termName = solarTerm(selectedDate);
  const badgeText = selectedMeta.rest ? t("休息") : selectedMeta.workday ? t("调休上班") : t("工作日");

  return (
    <section className="td-panel td-rise p-5">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium tracking-wide text-foreground">
          <CalendarDays className="size-4 text-muted-foreground" />
          {t("日历")}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            aria-label={t("上个月")}
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <span className="min-w-[86px] text-center text-xs tabular-nums text-foreground/85">
            {t("{year} 年 {month} 月", { year: view.year, month: view.month + 1 })}
          </span>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            aria-label={t("下个月")}
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={gotoToday}
            className="td-btn td-inset ml-1 h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            {t("回今天")}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-7 gap-1">
        {WEEK_HEADERS.map((label, index) => (
          <div
            key={label}
            className={[
              "pb-1 text-center text-[11px] font-medium",
              index >= 5 ? "text-muted-foreground/70" : "text-muted-foreground",
            ].join(" ")}
          >
            {t(label)}
          </div>
        ))}

        {cells.map((cell) => (
          <DayCell
            key={cell.key}
            cell={cell}
            todayKey={todayKey}
            selectedKey={selectedKey}
            todoCount={countByDay.get(cell.key) ?? 0}
            onSelect={selectDay}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground/75">{t("按月 / 按年导出含待办与备注的 CSV")}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={exportMonthCsv}
            className="td-btn td-inset h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <Download className="size-3" />
            {t("本月 CSV")}
          </button>
          <button
            type="button"
            onClick={exportYearCsv}
            className="td-btn td-inset h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <Download className="size-3" />
            {t("本年 CSV")}
          </button>
        </div>
      </div>

      {!selectedMeta.covered ? (
        <p className="mt-3 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-300">
          {t("{year} 年官方放假安排尚未内置，仅按周末判断休息。", { year: selectedDate.getFullYear() })}
        </p>
      ) : null}

      {/* 选中日编辑区 */}
      <div className="mt-4 border-t border-border/60 pt-4">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h3 className="text-sm font-medium text-foreground">{formatFullDate(selectedDate, lang)}</h3>
          {holidayName ? <span className="text-xs text-rose-400">{t(holidayName)}</span> : null}
          {!holidayName && festivalName ? (
            <span className="text-xs text-rose-400/85">{t(festivalName)}</span>
          ) : null}
          {termName && termName !== "清明" ? (
            <span className="text-xs text-emerald-400">{t(termName)}</span>
          ) : null}
          <span className="text-xs text-muted-foreground">{lunarLabel(selectedDate, lang)}</span>
          <span
            className={[
              "rounded px-1.5 text-[11px] leading-[17px]",
              selectedMeta.rest
                ? "bg-emerald-500/15 text-emerald-400"
                : selectedMeta.workday
                  ? "bg-orange-500/15 text-orange-400"
                  : "bg-muted text-muted-foreground",
            ].join(" ")}
          >
            {badgeText}
          </span>
          {isEditingOtherDay ? (
            <span className="text-[11px] text-muted-foreground/80">
              {selectedKey < todayKey ? t("正在编辑历史日期") : t("正在编辑未来日期")}
            </span>
          ) : null}
        </div>

        <div className="td-inset mt-3 flex items-center rounded-xl px-3 py-2 transition-colors duration-150 focus-within:border-ring/60">
          <input
            ref={noteRef}
            value={noteDraft}
            maxLength={60}
            aria-label={t("当天备注")}
            placeholder={t("给这天留一句话，如「出差上海」")}
            className="td-input text-sm"
            onChange={(event) => setNoteDraft(event.target.value)}
            onBlur={commitNote}
            onKeyDown={(event) => {
              // 输入法组字时的回车是在选字，不能当成提交
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                // 失焦时会保存，这里只负责离开输入框
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
          />
          <span className="shrink-0 pl-2 text-[11px] tabular-nums text-muted-foreground/70">{noteDraft.length}/60</span>
        </div>

        <div className="td-inset mt-2 flex items-center gap-2 rounded-xl px-3 py-2 transition-colors duration-150 focus-within:border-ring/60">
          <input
            value={todoDraft}
            maxLength={140}
            aria-label={t("为 {date} 新增待办", { date: selectedKey })}
            placeholder={isEditingOtherDay ? t("给这一天补一件要做的事") : t("记一件今天要完成的事")}
            className="td-input text-sm"
            onChange={(event) => setTodoDraft(event.target.value)}
            onKeyDown={(event) => {
              // 输入法组字时的回车是在选字，不能当成提交
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                addTodo();
              }
            }}
          />
          <button
            type="button"
            onClick={addTodo}
            disabled={!todoDraft.trim()}
            aria-label={t("添加待办")}
            className="td-btn size-7 shrink-0 bg-primary/90 text-primary-foreground hover:bg-primary disabled:pointer-events-none disabled:opacity-35"
          >
            <Plus className="size-4" />
          </button>
        </div>

        {selectedTodos.length > 0 ? (
          <ul className="td-scroll mt-2 flex max-h-[30vh] flex-col gap-1.5 overflow-y-auto pr-1">
            {selectedTodos.map((todo) => (
              <DayTodoRow
                key={todo.id}
                todo={todo}
                onToggle={toggleTodo}
                onRemove={removeTodo}
                onRename={renameTodo}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-center text-xs text-muted-foreground/80">{t("这一天还没有待办")}</p>
        )}

        {settings.showTimer ? (
          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-muted-foreground/80">
            <span>
              {t("当天专注")} <span className="tabular-nums text-foreground/80">{selectedFocus}</span> {t("段")}
              {selectedFocus === 0 ? t(" · 尚无记录") : ""}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => adjustFocus(-1)}
                disabled={selectedFocus === 0}
                aria-label={t("减少 {date} 的专注段数", { date: selectedKey })}
                className="td-btn td-inset size-6 text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
              >
                <Minus className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => adjustFocus(1)}
                aria-label={t("增加 {date} 的专注段数", { date: selectedKey })}
                className="td-btn td-inset size-6 text-muted-foreground hover:text-foreground"
              >
                <Plus className="size-3" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
