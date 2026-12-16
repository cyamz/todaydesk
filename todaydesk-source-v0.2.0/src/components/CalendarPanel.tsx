// 日历面板：月视图 + 节假日/农历标注 + 选中日（含历史与未来日期）编辑区。
// DayCell、DayEditor、DayTodoRow 与本容器共享选中态和写入回调，属紧耦合父子组件，全部内联在本文件。
// 数据读写只用 @/lib/storage 的 useAppState / setState，不通过 props 传业务数据。
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Minus, Pencil, Plus, X } from "lucide-react";
import { dateKey, dateOfKey, formatFullDate, pad2 } from "@/lib/dates";
import { dayMeta } from "@/lib/holidays";
import { lunarLabel } from "@/lib/lunar";
import { useTodayKey } from "@/hooks/use-today";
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
  const { date, key, inMonth } = cell;
  const meta = dayMeta(date);
  const label = meta.holiday ?? meta.festival ?? "";
  const lunar = lunarLabel(date);
  const isToday = key === todayKey;
  const isSelected = key === selectedKey;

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
      aria-label={`${formatFullDate(date)}${label ? `，${label}` : ""}${meta.rest ? "，休息" : ""}${meta.workday ? "，调休上班" : ""}`}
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
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-orange-500/15 text-orange-600 dark:text-orange-400",
          ].join(" ")}
        >
          {meta.rest ? "休" : "班"}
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
            : label
              ? "font-medium text-rose-500/90 dark:text-rose-400/90"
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
        aria-label={todo.done ? `把「${todo.text}」标记为未完成` : `完成「${todo.text}」`}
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
          aria-label="编辑待办内容"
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
          title="双击编辑"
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
          aria-label={`编辑「${todo.text}」`}
          className="td-btn size-6 shrink-0 text-muted-foreground opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-foreground"
        >
          <Pencil className="size-3" />
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => onRemove(todo.id)}
        aria-label={`删除「${todo.text}」`}
        className="td-btn size-6 shrink-0 text-muted-foreground opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-destructive"
      >
        <X className="size-3.5" />
      </button>
    </li>
  );
}

export function CalendarPanel() {
  const { todos, dayNotes, focusLog } = useAppState();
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

  const holidayName = selectedMeta.holiday ?? "";
  const festivalName = selectedMeta.festival ?? "";
  const badgeText = selectedMeta.rest ? "休息" : selectedMeta.workday ? "调休上班" : "工作日";

  return (
    <section className="td-panel td-rise p-5">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium tracking-wide text-foreground">
          <CalendarDays className="size-4 text-muted-foreground" />
          日历
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            aria-label="上个月"
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <span className="min-w-[86px] text-center text-xs tabular-nums text-foreground/85">
            {view.year} 年 {view.month + 1} 月
          </span>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            aria-label="下个月"
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={gotoToday}
            className="td-btn td-inset ml-1 h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            回今天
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
            {label}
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

      {!selectedMeta.covered ? (
        <p className="mt-3 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-400">
          {selectedDate.getFullYear()} 年的官方放假安排尚未内置，仅按周末判断休息。
        </p>
      ) : null}

      {/* 选中日编辑区 */}
      <div className="mt-4 border-t border-border/60 pt-4">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h3 className="text-sm font-medium text-foreground">{formatFullDate(selectedDate)}</h3>
          {holidayName ? <span className="text-xs text-rose-500 dark:text-rose-400">{holidayName}</span> : null}
          {!holidayName && festivalName ? (
            <span className="text-xs text-rose-500/85 dark:text-rose-400/85">{festivalName}</span>
          ) : null}
          <span className="text-xs text-muted-foreground">{lunarLabel(selectedDate)}</span>
          <span
            className={[
              "rounded px-1.5 text-[11px] leading-[17px]",
              selectedMeta.rest
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : selectedMeta.workday
                  ? "bg-orange-500/15 text-orange-600 dark:text-orange-400"
                  : "bg-muted text-muted-foreground",
            ].join(" ")}
          >
            {badgeText}
          </span>
          {isEditingOtherDay ? (
            <span className="text-[11px] text-muted-foreground/80">正在编辑{selectedKey < todayKey ? "历史" : "未来"}日期</span>
          ) : null}
        </div>

        <div className="td-inset mt-3 flex items-center rounded-xl px-3 py-2 transition-colors duration-150 focus-within:border-ring/60">
          <input
            ref={noteRef}
            value={noteDraft}
            maxLength={60}
            aria-label="当天备注"
            placeholder="给这天留一句话，如「出差上海」"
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
            aria-label={`为 ${selectedKey} 新增待办`}
            placeholder={isEditingOtherDay ? "给这一天补一件要做的事" : "记一件今天要完成的事"}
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
            aria-label="添加待办"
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
          <p className="mt-3 text-center text-xs text-muted-foreground/80">这一天还没有待办</p>
        )}

        <div className="mt-2.5 flex items-center gap-2 text-[11px] text-muted-foreground/80">
          <span>
            当天专注 <span className="tabular-nums text-foreground/80">{selectedFocus}</span> 段
            {selectedFocus === 0 ? " · 尚无记录" : ""}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => adjustFocus(-1)}
              disabled={selectedFocus === 0}
              aria-label={`减少 ${selectedKey} 的专注段数`}
              className="td-btn td-inset size-6 text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
            >
              <Minus className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => adjustFocus(1)}
              aria-label={`增加 ${selectedKey} 的专注段数`}
              className="td-btn td-inset size-6 text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
