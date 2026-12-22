// 今日待办面板：以「今天」为主列表，同时处理之前遗留的事。
// - 今天：归属今天的待办，可勾选、编辑（双击文字，或悬停后点铅笔）、删除。
// - 之前未完成：归属更早日期且没做完的，可一键移到今天，不必再去日历里逐日翻找。
// - 往期已完成：按日期归档，默认收起。
// 未来日期的待办仍在日历面板里安排。
// TodoRow 与父容器共享 group hover、勾选动画等紧耦合状态，按约定内联在同一文件实现。
import { useMemo, useState } from "react";
import { Check, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { dateOfKey, relativeDayLabel, shortDateLabel } from "@/lib/dates";
import { useTodayKey } from "@/hooks/use-today";
import { createId, setState, useAppState } from "@/lib/storage";
import { useLanguage, useT } from "@/hooks/use-i18n";
import type { TodoItem } from "@/lib/types";

/** 未完成在前（按创建时间升序），已完成沉底（按完成时间降序） */
function sortTodos(items: TodoItem[]): TodoItem[] {
  const open = items.filter((t) => !t.done).sort((a, b) => a.createdAt - b.createdAt);
  const done = items.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  return [...open, ...done];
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

type TodoRowProps = {
  todo: TodoItem;
  /** 不属于今天的条目前面的日期标签，如「昨天」 */
  dayLabel?: string;
  /** 提供时显示「移到今天」 */
  onMoveToToday?: (id: string) => void;
};

function TodoRow({ todo, dayLabel, onMoveToToday }: TodoRowProps) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(todo.text);

  function startEdit(): void {
    setDraft(todo.text);
    setEditing(true);
  }

  function cancelEdit(): void {
    setEditing(false);
    setDraft(todo.text);
  }

  function commit(): void {
    const text = draft.trim();
    // 清空或没改等同于放弃
    if (text && text !== todo.text) renameTodo(todo.id, text);
    setEditing(false);
    setDraft(text || todo.text);
  }

  return (
    <li className="td-inset group flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition-colors duration-150 hover:border-border">
      <button
        type="button"
        onClick={() => toggleTodo(todo.id)}
        aria-label={todo.done ? t("把「{text}」标记为未完成", { text: todo.text }) : t("完成「{text}」", { text: todo.text })}
        aria-pressed={todo.done}
        className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
          todo.done
            ? "border-transparent bg-primary text-primary-foreground"
            : "border-muted-foreground/45 text-transparent hover:border-foreground/60"
        }`}
      >
        <Check className={`size-3 stroke-[3] ${todo.done ? "opacity-100" : "opacity-0"}`} />
      </button>

      {dayLabel ? (
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] leading-none text-muted-foreground">{dayLabel}</span>
      ) : null}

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
            } else if (event.key === "Escape") {
              event.preventDefault();
              cancelEdit();
            }
          }}
          className="td-input flex-1 rounded-md border border-border/70 bg-background/50 px-2 py-0.5 text-sm focus:border-ring/60"
        />
      ) : (
        <span
          onDoubleClick={startEdit}
          title={t("双击编辑")}
          className={`flex-1 break-words text-sm leading-relaxed transition-colors duration-200 ${
            todo.done ? "text-muted-foreground/60 line-through decoration-muted-foreground/40" : "text-foreground"
          }`}
        >
          {todo.text}
        </span>
      )}

      {onMoveToToday ? (
        <button
          type="button"
          onClick={() => onMoveToToday(todo.id)}
          aria-label={t("把「{text}」移到今天", { text: todo.text })}
          className="td-btn shrink-0 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
        >
          {t("移到今天")}
        </button>
      ) : null}

      {editing ? null : (
        <button
          type="button"
          onClick={startEdit}
          aria-label={t("编辑「{text}」", { text: todo.text })}
          className="td-btn size-7 shrink-0 text-muted-foreground opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-foreground"
        >
          <Pencil className="size-3.5" />
        </button>
      )}

      <button
        type="button"
        onClick={() => removeTodo(todo.id)}
        aria-label={t("删除「{text}」", { text: todo.text })}
        className="td-btn size-7 shrink-0 text-muted-foreground opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
      </button>
    </li>
  );
}

export function TodoPanel() {
  const { todos, dayNotes } = useAppState();
  const t = useT();
  const lang = useLanguage();
  const [draft, setDraft] = useState("");
  const [showArchive, setShowArchive] = useState(false);
  const today = useTodayKey();
  const todayDate = useMemo(() => dateOfKey(today), [today]);

  const todayTodos = useMemo(() => todos.filter((t) => t.day === today), [todos, today]);
  const sorted = useMemo(() => sortTodos(todayTodos), [todayTodos]);
  const doneCount = todayTodos.filter((t) => t.done).length;
  const total = todayTodos.length;

  /** 更早日期里没做完的：最早的排最前，拖得越久的越该先处理 */
  const overdue = useMemo(
    () =>
      todos
        .filter((t) => t.day < today && !t.done)
        .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt),
    [todos, today],
  );

  /** 往期里已完成的，按日期倒序归档；没做完的已经列在「之前未完成」里，这里不重复 */
  const archive = useMemo(() => {
    const groups = new Map<string, TodoItem[]>();
    for (const todo of todos) {
      if (todo.day < today && todo.done) groups.set(todo.day, [...(groups.get(todo.day) ?? []), todo]);
    }
    return [...groups]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([day, items]) => ({ day, items: sortTodos(items), label: shortDateLabel(dateOfKey(day), todayDate, lang), note: dayNotes[day] ?? "" }));
  }, [todos, dayNotes, today, todayDate, lang]);
  const archiveCount = archive.reduce((sum, group) => sum + group.items.length, 0);
  const futureCount = todos.reduce((sum, t) => sum + (t.day > today ? 1 : 0), 0);

  function submit(): void {
    const text = draft.trim();
    if (!text) return;
    setState((prev) => ({
      todos: [...prev.todos, { id: createId(), text, day: today, done: false, createdAt: Date.now(), doneAt: null }],
    }));
    setDraft("");
  }

  function clearDone(): void {
    setState((prev) => ({ todos: prev.todos.filter((t) => !(t.day === today && t.done)) }));
  }

  function moveToToday(ids: string[]): void {
    const moving = new Set(ids);
    setState((prev) => ({ todos: prev.todos.map((t) => (moving.has(t.id) ? { ...t, day: today } : t)) }));
  }

  return (
    <section className="td-panel td-rise flex flex-col p-5">
      <header className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">{t("今日待办")}</h2>
        <span className="text-xs tabular-nums text-muted-foreground">
          {total === 0 ? t("今天还没有安排") : t("已完成 {done}/{total}", { done: doneCount, total })}
        </span>
      </header>

      <div className="td-inset mb-4 flex items-center gap-2 rounded-xl px-3 py-2 transition-colors duration-150 focus-within:border-ring/60">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={t("记一件今天要完成的事")}
          aria-label={t("新增待办事项")}
          maxLength={140}
          className="td-input text-sm"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!draft.trim()}
          aria-label={t("添加待办")}
          className="td-btn size-7 shrink-0 bg-primary/90 text-primary-foreground hover:bg-primary disabled:pointer-events-none disabled:opacity-35"
        >
          <Plus className="size-4" />
        </button>
      </div>

      {sorted.length > 0 ? (
        <>
          <ul className="td-scroll flex max-h-[34vh] flex-col gap-2 overflow-y-auto pr-1">
            {sorted.map((todo) => (
              <TodoRow key={todo.id} todo={todo} />
            ))}
          </ul>
          {doneCount > 0 ? (
            <button
              type="button"
              onClick={clearDone}
              className="td-btn mt-2 self-start text-xs text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
            >
              {t("清除已完成（{count}）", { count: doneCount })}
            </button>
          ) : null}
        </>
      ) : (
        <p className="py-6 text-center text-xs leading-relaxed text-muted-foreground/80">
          {t("先写下一件要做的事，")}
          <br />
          {t("让今天有个明确的起点。")}
        </p>
      )}

      {overdue.length > 0 ? (
        <div className="mt-4 border-t border-border/50 pt-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">
              {t("之前未完成")} <span className="tabular-nums text-foreground/70">{overdue.length}</span>
            </h3>
            <button
              type="button"
              onClick={() => moveToToday(overdue.map((t) => t.id))}
              className="td-btn text-[11px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("全部移到今天")}
            </button>
          </div>
          <ul className="td-scroll flex max-h-[24vh] flex-col gap-2 overflow-y-auto pr-1">
            {overdue.map((todo) => (
              <TodoRow
                key={todo.id}
                todo={todo}
                dayLabel={relativeDayLabel(todo.day, todayDate, lang)}
                onMoveToToday={(id) => moveToToday([id])}
              />
            ))}
          </ul>
        </div>
      ) : null}

      {archiveCount > 0 ? (
        <div className="mt-3 border-t border-border/50 pt-3">
          <button
            type="button"
            onClick={() => setShowArchive((v) => !v)}
            aria-expanded={showArchive}
            className="td-btn -ml-1 gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className={`size-3.5 transition-transform duration-200 ${showArchive ? "rotate-90" : ""}`} />
            {showArchive ? t("收起往期") : t("查看往期已完成（{count}）", { count: archiveCount })}
          </button>
          {showArchive ? (
            <ul className="td-scroll mt-2 flex max-h-[30vh] flex-col gap-3 overflow-y-auto pr-1">
              {archive.map((group) => (
                <li key={group.day} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline gap-2 px-1 text-[11px]">
                    <span className="shrink-0 font-medium text-foreground/70">{group.label}</span>
                    {group.note ? <span className="truncate text-muted-foreground/80">· {group.note}</span> : null}
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {group.items.map((todo) => (
                      <TodoRow key={todo.id} todo={todo} />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {futureCount > 0 ? (
        <p className="mt-3 text-[11px] text-muted-foreground/70">
          {t("另有 {count} 条安排在之后的日期，可在日历里查看", { count: futureCount })}
        </p>
      ) : null}
    </section>
  );
}
