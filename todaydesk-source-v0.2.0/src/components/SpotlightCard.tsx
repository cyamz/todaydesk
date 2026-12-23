// 聚光灯：同一时间只允许一张活跃主线卡片（活跃槽位由 storage.normalize 兜底保证唯一）。
// 宵禁之后这里换成封盘存盘卡片；冻结或完成必须先写清卡点与下一步，离开才有存盘。
import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Copy, Play, Plus, Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { nowDate, subscribeClock } from "@/lib/clock";
import { useTodayKey } from "@/hooks/use-today";
import { createId, getSnapshot, setState, useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";
import { requestFocus } from "@/lib/focus-request";
import {
  BRANCH_KINDS,
  buildResumePrompt,
  curfewState,
  KIND_LABELS,
  LIMITS,
  staleDaysOf,
} from "@/lib/commander";
import type { Branch, BranchKind } from "@/lib/types";

function patchBranch(id: string, patch: Partial<Branch>): void {
  setState((prev) => ({
    branches: prev.branches.map((b) => (b.id === id ? { ...b, ...patch } : b)),
  }));
}

/** 已冻结与已完成的主线：默认收起，冻结项在槽位空出时可解冻 */
function ArchivedList({ items, canRestore }: { items: Branch[]; canRestore: boolean }) {
  const t = useT();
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
              {b.blocker ? (
                <p className="break-words text-[11px] leading-relaxed text-muted-foreground">
                  {t("卡点")}：{b.blocker}
                </p>
              ) : null}
              {b.nextAction ? (
                <p className="break-words text-[11px] leading-relaxed text-muted-foreground">
                  {t("下一步")}：{b.nextAction}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** 宵禁之后：不再展示主线内容，只留一句存盘。有活跃主线就写进它的下一步，否则记进今日备注 */
function CurfewCard({ active }: { active: Branch | undefined }) {
  const t = useT();
  const today = useTodayKey();
  const { dayNotes } = useAppState();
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
        <span className="text-[11px] text-muted-foreground">{t("宵禁中")}</span>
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
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<BranchKind>("topic");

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
        {BRANCH_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={`td-btn h-7 px-2.5 text-[11px] ${
              kind === k ? "bg-primary text-primary-foreground hover:bg-primary" : "td-inset text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(KIND_LABELS[k])}
          </button>
        ))}
      </div>
      <ArchivedList items={archived} canRestore={!hasActive} />
    </section>
  );
}

function ActiveCard({ branch, now, archived }: { branch: Branch; now: Date; archived: Branch[] }) {
  const t = useT();
  const { settings } = useAppState();
  const [blocker, setBlocker] = useState(branch.blocker);
  const [nextAction, setNextAction] = useState(branch.nextAction);
  const [prompt, setPrompt] = useState(branch.prompt);
  const [showPrompt, setShowPrompt] = useState(branch.prompt.trim().length > 0);

  // 换了另一条主线（或从别处更新）：草稿跟着重置
  useEffect(() => {
    setBlocker(branch.blocker);
    setNextAction(branch.nextAction);
    setPrompt(branch.prompt);
  }, [branch.id]);

  const idleDays = staleDaysOf(branch.updatedAt, now.getTime());
  const stale = idleDays >= settings.staleDays;
  const hasCheckpoint = blocker.trim().length > 0 && nextAction.trim().length > 0;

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
    const text = buildResumePrompt({
      ...branch,
      blocker: blocker.trim(),
      nextAction: nextAction.trim(),
      prompt: prompt.trim(),
    });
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
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] leading-none text-muted-foreground">
          {t(KIND_LABELS[branch.kind])}
        </span>
      </header>

      {stale ? (
        <p className="mb-3 rounded-xl border border-dashed border-border/70 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          {t("这条主线已经 {n} 天没有动静了：继续推进，或者冻结它。", { n: idleDays })}
        </p>
      ) : null}

      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-muted-foreground">{t("卡点（一句话）")}</span>
        <input
          value={blocker}
          maxLength={LIMITS.blocker}
          onChange={(event) => setBlocker(event.target.value)}
          onBlur={() => {
            setBlocker(blocker.trim());
            commitField("blocker", blocker);
          }}
          placeholder={t("现在卡在哪一步")}
          className="td-input td-inset rounded-xl px-3 py-2 text-xs focus:border-ring/60"
        />
      </label>

      <label className="mt-2.5 flex flex-col gap-1">
        <span className="text-[11px] text-muted-foreground">{t("下一步（一个具体动作）")}</span>
        <input
          value={nextAction}
          maxLength={LIMITS.nextAction}
          onChange={(event) => setNextAction(event.target.value)}
          onBlur={() => {
            setNextAction(nextAction.trim());
            commitField("nextAction", nextAction);
          }}
          placeholder={t("下次打开先做这一件事")}
          className="td-input td-inset rounded-xl px-3 py-2 text-xs focus:border-ring/60"
        />
      </label>

      <button
        type="button"
        onClick={() => setShowPrompt((v) => !v)}
        aria-expanded={showPrompt}
        className="td-btn mt-2.5 self-start gap-1 px-1 text-[11px] text-muted-foreground hover:text-foreground"
      >
        {showPrompt ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        {t("上下文与续接 Prompt")}
      </button>
      {showPrompt ? (
        <textarea
          value={prompt}
          maxLength={LIMITS.prompt}
          rows={4}
          onChange={(event) => setPrompt(event.target.value)}
          onBlur={() => {
            setPrompt(prompt.trim());
            commitField("prompt", prompt);
          }}
          placeholder={t("背景、约束、链接都可以写在这里；点「复制续接 Prompt」会连同卡点与下一步一起带走")}
          aria-label={t("上下文与续接 Prompt")}
          className="td-input td-inset td-scroll mt-1.5 resize-y rounded-xl px-3 py-2 text-xs leading-relaxed focus:border-ring/60"
        />
      ) : null}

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

  if (curfew.active) return <CurfewCard active={active} />;
  if (!active) return <EmptySpotlight archived={archived} hasActive={false} />;
  return <ActiveCard branch={active} now={now} archived={archived} />;
}
