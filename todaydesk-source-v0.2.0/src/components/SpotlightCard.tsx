// 聚光灯：同一时间只允许一张活跃主线卡片（活跃槽位由 storage.normalize 兜底保证唯一）。
// 宵禁之后这里换成封盘存盘卡片；冻结或完成必须先写清卡点与下一步，离开才有存盘。
import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, ChevronRight, Copy, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { nowDate, subscribeClock } from "@/lib/clock";
import { useTodayKey } from "@/hooks/use-today";
import { createId, getSnapshot, setState, useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";
import { requestFocus } from "@/lib/focus-request";
import { buildResumePrompt, type CurfewState, curfewState, LIMITS, resolveKind, staleDaysOf, tagLabel } from "@/lib/commander";
import {
  appendEntry,
  branchProgress,
  editEntry,
  filledCount,
  hintOf,
  nextEmptyField,
  removeEntry,
  toggleEntry,
} from "@/lib/branch-details";
import { FIELD_VALUE_MAX, fieldLabel, hintText, templateOf } from "@/lib/templates";
import type { Branch, BranchKind, BranchRecord, BranchTemplate, TemplateField } from "@/lib/types";

function patchBranch(id: string, patch: Partial<Branch>): void {
  setState((prev) => ({
    branches: prev.branches.map((b) => (b.id === id ? { ...b, ...patch } : b)),
  }));
}

function recordTime(at: number): string {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 已冻结与已完成的主线：默认收起，冻结项在槽位空出时可解冻 */
function ArchivedList({ items, canRestore }: { items: Branch[]; canRestore: boolean }) {
  const t = useT();
  const { settings } = useAppState();
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;

  function restore(id: string): void {
    patchBranch(id, { status: "active", frozenAt: null, updatedAt: Date.now() });
    toast.success(t("已解冻为主线"));
  }

  function remove(id: string): void {
    setState((prev) => ({ branches: prev.branches.filter((b) => b.id !== id) }));
  }

  return (
    <div className="mt-3 border-t border-border/50 pt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="td-btn -ml-1 gap-1 px-1 text-xs text-muted-foreground hover:text-foreground"
      >
        {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        {t("已收起的主线（{n}）", { n: items.length })}
      </button>
      {open ? (
        <ul className="td-scroll mt-2 flex max-h-[26vh] flex-col gap-2 overflow-y-auto pr-1">
          {items.map((b) => (
            <li key={b.id} className="td-inset flex flex-col gap-1 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2">
                <span className={`min-w-0 flex-1 truncate text-xs ${b.status === "done" ? "text-muted-foreground" : "text-foreground"}`}>
                  {b.title}
                </span>
                <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] leading-none text-muted-foreground">
                  {b.status === "done" ? t("已完成") : t("已冻结")}
                </span>
                {canRestore && b.status === "frozen" ? (
                  <button
                    type="button"
                    onClick={() => restore(b.id)}
                    className="td-btn shrink-0 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    {t("解冻")}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => remove(b.id)}
                  aria-label={t("删除「{title}」", { title: b.title })}
                  className="td-btn size-7 shrink-0 text-muted-foreground/70 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
              {(() => {
                // 收起的主线也按它自己的分类模板展示：冰起来的东西，回来还得认得
                const template = templateOf(settings.templates, resolveKind(settings.tags, b.kind));
                return template.fields
                  .map((field) => ({ field, entries: (b.details[field.id] ?? []).filter((e) => e.text.trim()) }))
                  .filter(({ entries }) => entries.length > 0)
                  .slice(0, 3)
                  .map(({ field, entries }) => (
                    <p key={field.id} className="break-words text-[11px] leading-relaxed text-muted-foreground">
                      {fieldLabel(t, field)}：{entries.map((e) => e.text).join("；").slice(0, 160)}
                    </p>
                  ));
              })()}
              {b.records.length > 0 ? (
                <details className="text-[11px] text-muted-foreground">
                  <summary className="cursor-pointer select-none">
                    {t("推进记录")} · {b.records.length}
                  </summary>
                  <ul className="mt-1 flex flex-col gap-1">
                    {b.records.map((r) => (
                      <li key={r.id} className="flex gap-2 leading-relaxed">
                        <span className="shrink-0 tabular-nums text-muted-foreground/70">{recordTime(r.createdAt)}</span>
                        <span className="min-w-0 break-words">{r.text}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** 宵禁之后：不再展示主线内容，只留一句存盘。有活跃主线就写进它的下一步，否则记进今日备注 */
function CurfewCard({ active, curfew }: { active: Branch | undefined; curfew: CurfewState }) {
  const t = useT();
  const today = useTodayKey();
  const { dayNotes, settings } = useAppState();
  // 到点后先给一段「刚封盘」的缓冲提示，过了这段时间只剩一句明早见，不再倒计时下一轮
  const settling = curfew.sinceMinutes < settings.curfewSettleMinutes;
  const initial = active ? active.nextAction : (dayNotes[today] ?? "");
  const [draft, setDraft] = useState(initial);

  function save(): void {
    const text = draft.trim().slice(0, LIMITS.nextAction);
    if (!text) return;
    if (active) {
      patchBranch(active.id, { nextAction: text, updatedAt: Date.now() });
    } else {
      setState((prev) => ({ dayNotes: { ...prev.dayNotes, [today]: text } }));
    }
    toast.success(t("已存盘，明天见"));
  }

  return (
    <section className="td-panel td-rise flex flex-col p-5">
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">{t("今日已封盘")}</h2>
        <span className="text-[11px] text-muted-foreground">
          {settling ? t("刚封盘 {n} 分钟", { n: curfew.sinceMinutes }) : t("明早见")}
        </span>
      </header>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {active ? t("把「{title}」的进度和明天第一步写一句话存盘，然后关机。", { title: active.title }) : t("把今天的进度和明天第一步写一句话存盘，然后关机。")}
      </p>
      <div className="td-inset mt-3 flex items-start gap-2 rounded-xl px-3 py-2 focus-within:border-ring/60">
        <textarea
          value={draft}
          maxLength={LIMITS.nextAction}
          rows={2}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t("明天打开后，先做的那一件事")}
          aria-label={t("存盘：明天的第一步")}
          className="td-input resize-none text-xs leading-relaxed"
        />
        <button
          type="button"
          onClick={save}
          disabled={!draft.trim()}
          className="td-btn shrink-0 bg-primary px-3 py-1 text-xs text-primary-foreground hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-35"
        >
          {t("存盘")}
        </button>
      </div>
    </section>
  );
}

/** 没有活跃主线时：直接开一条 */
function EmptySpotlight({ archived, hasActive }: { archived: Branch[]; hasActive: boolean }) {
  const t = useT();
  const { settings } = useAppState();
  const [title, setTitle] = useState("");
  // 分类是用户可编辑的标签，这里跟着设置里的第一类走
  const [kind, setKind] = useState<BranchKind>(() => resolveKind(settings.tags, null));
  // 先看看这一类主线会记哪些东西，再决定开不开
  const outline = templateOf(settings.templates, kind);

  function create(): void {
    const text = title.trim().slice(0, LIMITS.title);
    if (!text) return;
    // 快速双击或状态尚未重渲染时，以存储里的最新快照为准，保证不会出现两条 active
    if (getSnapshot().branches.some((b) => b.status === "active")) {
      toast.error(t("主线槽位已占用：先完成或冻结当前主线"));
      return;
    }
    const now = Date.now();
    const branch: Branch = {
      id: createId(),
      title: text,
      kind,
      status: "active",
      blocker: "",
      nextAction: "",
      prompt: "",
      createdAt: now,
      updatedAt: now,
      frozenAt: null,
      doneAt: null,
      records: [],
      details: {},
    };
    setState((prev) => ({ branches: [...prev.branches, branch] }));
    setTitle("");
  }

  return (
    <section className="td-panel td-rise flex flex-col p-5">
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">{t("当前的唯一主线")}</h2>
        <span className="text-xs text-muted-foreground">{t("槽位空着")}</span>
      </header>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t("同一时间只养一条主线。新开一条，就意味着其他念头只能待在捕获箱里。")}
      </p>
      <div className="td-inset mt-3 flex items-center gap-2 rounded-xl px-3 py-2 focus-within:border-ring/60">
        <input
          value={title}
          maxLength={LIMITS.title}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              create();
            }
          }}
          placeholder={t("现在最想打穿的那件事")}
          aria-label={t("主线标题")}
          className="td-input text-sm"
        />
        <button
          type="button"
          onClick={create}
          disabled={!title.trim() || hasActive}
          aria-label={t("开为主线")}
          className="td-btn size-7 shrink-0 bg-primary/90 text-primary-foreground hover:bg-primary disabled:pointer-events-none disabled:opacity-35"
        >
          <Plus className="size-4" />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {settings.tags.map((tag) => (
          <button
            key={tag.id}
            type="button"
            aria-pressed={kind === tag.id}
            onClick={() => setKind(tag.id)}
            className={`td-btn h-7 px-2.5 text-[11px] ${
              kind === tag.id
                ? "bg-primary text-primary-foreground hover:bg-primary"
                : "td-inset text-muted-foreground hover:text-foreground"
            }`}
          >
            {tag.label}
          </button>
        ))}
      </div>
      {outline.fields.length > 0 ? (
        <p className="mt-2.5 flex flex-wrap items-center gap-1.5 px-0.5 text-[11px] leading-relaxed text-muted-foreground/80">
          <span>{t("这类主线会记：")}</span>
          {outline.fields.map((field) => (
            <span key={field.id} className="rounded-full bg-muted/70 px-2 py-0.5 leading-none">
              {fieldLabel(t, field)}
            </span>
          ))}
        </p>
      ) : null}
      <ArchivedList items={archived} canRestore={!hasActive} />
    </section>
  );
}

/** 一条主线的一块内容：笔记写一段，清单一条一个勾 */
function DetailsField({ branch, field }: { branch: Branch; field: TemplateField }) {
  const t = useT();
  const entries = filledCount(branch, field.id);
  const [open, setOpen] = useState(entries > 0);
  const [draft, setDraft] = useState("");
  const note = field.kind === "note" ? branch.details[field.id]?.[0] : undefined;

  function save(text: string): void {
    const next = appendEntry(branch, field, text);
    patchBranch(branch.id, { details: next, updatedAt: Date.now() });
  }

  function add(): void {
    const text = draft.trim().slice(0, FIELD_VALUE_MAX);
    if (!text) return;
    save(text);
    setDraft("");
  }

  return (
    <div className="td-inset rounded-xl px-3 py-2">
      {(() => {
        const fieldEntries = branch.details[field.id] ?? [];
        if (field.kind !== "checklist" || fieldEntries.length === 0) return null;
        // 清单里勾掉多少，块名下面那条细线就走多少
        const ratio = fieldEntries.filter((entry) => entry.done).length / fieldEntries.length;
        return (
          <div className="mb-1.5 h-0.5 w-full overflow-hidden rounded-full bg-muted/70">
            <div className="h-full rounded-full bg-primary/60" style={{ width: `${Math.round(ratio * 100)}%` }} />
          </div>
        );
      })()}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 text-left"
      >
        {open ? (
          <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
        )}
        <span className="text-[11px] font-medium text-foreground">{fieldLabel(t, field)}</span>
        <span className="text-[10px] tabular-nums text-muted-foreground/70">
          {field.kind === "checklist"
            ? t("{a}/{b}", { a: branch.details[field.id]?.filter((e) => e.done).length ?? 0, b: entries })
            : entries > 0
              ? t("已填")
              : t("空")}
        </span>
      </button>
      {open ? (
        <div className="mt-2 flex flex-col gap-1.5">
          {note ? (
            <textarea
              defaultValue={note.text}
              maxLength={FIELD_VALUE_MAX}
              rows={Math.min(8, Math.max(2, Math.ceil(note.text.length / 34)))}
              onBlur={(event) => {
                const text = event.target.value.trim();
                if (text === note.text) return;
                const next = text
                  ? { ...branch.details, [field.id]: [{ ...note, text }] }
                  : Object.fromEntries(Object.entries(branch.details).filter(([key]) => key !== field.id));
                patchBranch(branch.id, { details: next, updatedAt: Date.now() });
              }}
              placeholder={hintText(t, { ...field, placeholder: hintOf(field) ?? "" })}
              aria-label={fieldLabel(t, field)}
              className="td-input td-scroll w-full resize-y rounded-lg border-transparent bg-transparent px-2 py-1.5 text-xs leading-relaxed"
            />
          ) : (
            <ul className="flex flex-col gap-0.5">
              {(branch.details[field.id] ?? []).map((entry) => (
                <li key={entry.id} className="flex items-start gap-1.5 rounded-lg px-0.5 py-0.5 hover:bg-background/40">
                  {field.kind === "checklist" ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={entry.done}
                      aria-label={t("勾掉「{name}」", { name: entry.text.slice(0, 20) })}
                      onClick={() => patchBranch(branch.id, { details: toggleEntry(branch, field.id, entry.id), updatedAt: Date.now() })}
                      className={`mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                        entry.done
                          ? "border-primary/70 bg-primary/80 text-primary-foreground"
                          : "border-border/80 text-transparent hover:border-ring/60"
                      }`}
                    >
                      <Check className="size-2.5" />
                    </button>
                  ) : (
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground/50" />
                  )}
                  <input
                    defaultValue={entry.text}
                    maxLength={FIELD_VALUE_MAX}
                    aria-label={fieldLabel(t, field)}
                    onBlur={(event) => {
                      const text = event.target.value.trim();
                      if (text === entry.text) return;
                      patchBranch(branch.id, { details: editEntry(branch, field.id, entry.id, text), updatedAt: Date.now() });
                    }}
                    className={`min-w-0 flex-1 bg-transparent py-0.5 text-xs leading-relaxed outline-none ${
                      entry.done ? "text-muted-foreground line-through" : "text-foreground"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => patchBranch(branch.id, { details: removeEntry(branch, field.id, entry.id), updatedAt: Date.now() })}
                    aria-label={t("删除「{name}」", { name: entry.text.slice(0, 20) })}
                    className="td-btn size-5 shrink-0 text-muted-foreground/60 hover:text-destructive"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {field.kind === "checklist" ? (
            <div className="mt-0.5 flex items-center gap-1.5">
              <input
                value={draft}
                maxLength={FIELD_VALUE_MAX}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    add();
                  }
                }}
                placeholder={hintOf(field) ?? t("加一条")}
                aria-label={t("加到「{name}」", { name: fieldLabel(t, field) })}
                className="min-w-0 flex-1 bg-transparent py-0.5 text-xs leading-relaxed outline-none placeholder:text-muted-foreground/50"
              />
              <button
                type="button"
                onClick={add}
                disabled={!draft.trim()}
                className="td-btn size-5 shrink-0 text-muted-foreground/70 hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
              >
                <Plus className="size-3" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function RecordsBlock({ branch }: { branch: Branch }) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const records = branch.records;

  function add(): void {
    const text = draft.trim().slice(0, LIMITS.record);
    if (!text) return;
    patchBranch(branch.id, {
      records: [...records, { id: createId(), text, createdAt: Date.now() }],
      updatedAt: Date.now(),
    });
    setDraft("");
  }

  function remove(id: string): void {
    patchBranch(branch.id, { records: records.filter((r) => r.id !== id) });
  }

  return (
    <div className="mt-3 border-t border-border/50 pt-3">
      <p className="text-[11px] text-muted-foreground">
        {t("推进记录")} · {records.length}
      </p>
      {records.length > 0 ? (
        <ul className="td-scroll mt-1.5 flex max-h-[18vh] flex-col gap-1.5 overflow-y-auto pr-1">
          {records.map((r: BranchRecord) => (
            <li key={r.id} className="td-inset flex items-start gap-2 rounded-xl px-2.5 py-1.5">
              <time className="shrink-0 pt-0.5 text-[10px] tabular-nums text-muted-foreground/70" dateTime={new Date(r.createdAt).toISOString()}>
                {recordTime(r.createdAt)}
              </time>
              <span className="min-w-0 flex-1 break-words text-xs leading-relaxed text-foreground">{r.text}</span>
              <button
                type="button"
                onClick={() => remove(r.id)}
                aria-label={t("删除这条记录")}
                className="td-btn size-6 shrink-0 text-muted-foreground/70 hover:text-destructive"
              >
                <Trash2 className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground/70">{t("还没有记录：每推进一次，就在这里记一句。")}</p>
      )}
      <div className="mt-2 flex items-center gap-2">
        <input
          value={draft}
          maxLength={LIMITS.record}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) add();
          }}
          placeholder={t("今天推进了什么？")}
          aria-label={t("记一条推进记录")}
          className="td-input td-inset min-w-0 flex-1 rounded-xl px-3 py-2 text-xs focus:border-ring/60"
        />
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim()}
          className="td-btn td-inset shrink-0 gap-1 px-3 py-2 text-xs text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          <Plus className="size-3.5" />
          {t("记下")}
        </button>
      </div>
    </div>
  );
}

function ActiveCard({ branch, now, archived }: { branch: Branch; now: Date; archived: Branch[] }) {
  const t = useT();
  const { settings } = useAppState();
  const [blocker, setBlocker] = useState(branch.blocker);
  const [nextAction, setNextAction] = useState(branch.nextAction);
  const [prompt, setPrompt] = useState(branch.prompt);

  // 换了另一条主线（或从别处更新）：草稿跟着重置
  useEffect(() => {
    setBlocker(branch.blocker);
    setNextAction(branch.nextAction);
    setPrompt(branch.prompt);
  }, [branch.id]);

  const idleDays = staleDaysOf(branch.updatedAt, now.getTime());
  const stale = idleDays >= settings.staleDays;
  const hasCheckpoint = blocker.trim().length > 0 && nextAction.trim().length > 0;
  // 这一类主线记哪些内容块、走到哪儿了：模板随分类变化，进度按块算
  const template = templateOf(settings.templates, resolveKind(settings.tags, branch.kind));
  const progress = branchProgress(branch, template);
  const hint = nextEmptyField(branch, template);

  function commitField(field: "blocker" | "nextAction" | "prompt", value: string): void {
    const text = value.trim().slice(0, LIMITS[field]);
    if (branch[field] === text) return;
    patchBranch(branch.id, { [field]: text, updatedAt: Date.now() });
  }

  function freeze(): void {
    if (!blocker.trim() || !nextAction.trim()) {
      toast.error(t("先写清卡点和下一步，再冻结"));
      return;
    }
    patchBranch(branch.id, {
      blocker: blocker.trim().slice(0, LIMITS.blocker),
      nextAction: nextAction.trim().slice(0, LIMITS.nextAction),
      prompt: prompt.trim().slice(0, LIMITS.prompt),
      status: "frozen",
      frozenAt: Date.now(),
      updatedAt: Date.now(),
    });
    toast.success(t("已冻结，槽位已腾出"));
  }

  function finish(): void {
    patchBranch(branch.id, {
      blocker: blocker.trim().slice(0, LIMITS.blocker),
      nextAction: nextAction.trim().slice(0, LIMITS.nextAction),
      prompt: prompt.trim().slice(0, LIMITS.prompt),
      status: "done",
      doneAt: Date.now(),
      updatedAt: Date.now(),
    });
    toast.success(t("已完成，槽位已腾出"));
  }

  async function copyPrompt(): Promise<void> {
    // 续接 Prompt 直接由各内容块拼出来：换了分类装了什么块，就带走什么
    const text = buildResumePrompt({
      ...branch,
      blocker: "",
      nextAction: "",
      prompt: "",
    }, template, branch.details);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("续接 Prompt 已复制"));
    } catch {
      toast.error(t("复制失败，请手动选中复制"));
    }
  }

  const focusStart = settings.focusStartMinutes;

  function startFocus(): void {
    requestFocus(focusStart);
    toast.success(t("已启动 {n} 分钟专注，先别看别的", { n: focusStart }));
  }

  return (
    <section className="td-panel td-rise flex flex-col p-5">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{t("当前主线")}</span>
          <h2 className="break-words text-base font-semibold leading-snug tracking-tight text-foreground">{branch.title}</h2>
        </div>
        {/* 分类胶囊本身就是下拉：分类是用户自建的标签，随时可以换 */}
        <label className="relative shrink-0">
          <span className="sr-only">{t("切换分类")}</span>
          <select
            value={resolveKind(settings.tags, branch.kind)}
            onChange={(event) => patchBranch(branch.id, { kind: event.target.value, updatedAt: Date.now() })}
            className="appearance-none rounded-full bg-muted py-1 pl-2 pr-5 text-[10px] leading-none text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
            aria-label={tagLabel(settings.tags, branch.kind)}
          >
            {settings.tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
        </label>
      </header>

      {stale ? (
        <p className="mb-3 rounded-xl border border-dashed border-border/70 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          {t("这条主线已经 {n} 天没有动静了。", { n: idleDays })}
        </p>
      ) : null}

      <div className="mb-3 flex items-center gap-2">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted/80" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label={t("这条主线的进度")}>
          <div className="h-full rounded-full bg-primary/80 transition-[width] duration-300" style={{ width: `${progress.percent}%` }} />
        </div>
        <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
          {t("进度 {n}%", { n: progress.percent })} · {t("{a}/{b} 块", { a: progress.touched, b: progress.total })}
        </span>
      </div>

      {template.fields.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          {template.fields.map((field) => (
            <DetailsField key={field.id} branch={branch} field={field} />
          ))}
        </div>
      ) : (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {t("这一类还没设置内容块：去设置 → 面板 → 分类标签里给它加几块。")}
        </p>
      )}

      {hint ? (
        <p className="mb-1 text-[11px] leading-relaxed text-muted-foreground/80">
          {t("下一块先补「{name}」", { name: fieldLabel(t, hint) })}
        </p>
      ) : null}

      <RecordsBlock branch={branch} />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {settings.showTimer ? (
          <button
            type="button"
            onClick={startFocus}
            className="td-btn gap-1.5 bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Play className="size-3.5" />
            {t("开始 {n} 分钟", { n: focusStart })}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void copyPrompt()}
          className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Copy className="size-3.5" />
          {t("复制续接 Prompt")}
        </button>
        <button
          type="button"
          onClick={freeze}
          disabled={!hasCheckpoint}
          title={hasCheckpoint ? undefined : t("先写清卡点和下一步")}
          className="td-btn td-inset gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          {t("冻结")}
        </button>
        <button
          type="button"
          onClick={finish}
          className="td-btn td-inset ml-auto gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Check className="size-3.5" />
          {t("完成")}
        </button>
      </div>

      <ArchivedList items={archived} canRestore={false} />
    </section>
  );
}

export function SpotlightCard() {
  const { branches, settings } = useAppState();
  const now = useSyncExternalStore(subscribeClock, nowDate, nowDate);
  const curfew = curfewState(now, settings.curfew);
  const active = branches.find((b) => b.status === "active");
  const archived = branches
    .filter((b) => b.status !== "active")
    .sort((a, b) => (b.frozenAt ?? b.doneAt ?? 0) - (a.frozenAt ?? a.doneAt ?? 0));

  if (curfew.active) return <CurfewCard active={active} curfew={curfew} />;
  if (!active) return <EmptySpotlight archived={archived} hasActive={false} />;
  return <ActiveCard branch={active} now={now} archived={archived} />;
}
