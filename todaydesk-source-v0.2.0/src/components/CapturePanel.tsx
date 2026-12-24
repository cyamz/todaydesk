// 捕获箱：所有新念头、想造的工具、想修的 Bug 都只在这里记一句话。
// 默认收起；刚需可直接立项，手痒与冷却中的条目折叠置灰，避免变成待办清单。
import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronRight, Lightbulb, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { nowDate, subscribeClock } from "@/lib/clock";
import { createId, getSnapshot, setState, useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";
import { coolingHoursLeft, isCooling, LIMITS, resolveKind, tagLabel } from "@/lib/commander";
import { fieldLabel, templateOf } from "@/lib/templates";
import type { Branch, BranchKind, Idea, IdeaNeed } from "@/lib/types";

export function CapturePanel() {
  const t = useT();
  const { ideas, branches, settings } = useAppState();
  const now = useSyncExternalStore(subscribeClock, nowDate, nowDate);
  // 冷却与「剩几小时」只需分钟级精度；按分钟取整，避免每一秒都重算分组
  const nowMs = Math.floor(now.getTime() / 60_000) * 60_000;

  const [open, setOpen] = useState(false);
  const [showFolded, setShowFolded] = useState(false);
  const [draft, setDraft] = useState("");
  // 分类与两条副标签都在设置里自建，这里只负责把它们显示出来
  const [kind, setKind] = useState<BranchKind>(() => resolveKind(settings.tags, null));
  const [need, setNeed] = useState<IdeaNeed>("itch");

  const hasActive = branches.some((b) => b.status === "active");

  const ready = useMemo(
    () => ideas.filter((idea) => idea.need === "blocker" || !isCooling(idea, nowMs)),
    [ideas, nowMs],
  );
  const folded = useMemo(
    () => ideas.filter((idea) => idea.need === "itch" && isCooling(idea, nowMs)),
    [ideas, nowMs],
  );

  function submit(): void {
    const text = draft.trim().slice(0, LIMITS.idea);
    if (!text) return;
    const createdAt = Date.now();
    const idea: Idea = {
      id: createId(),
      text,
      kind,
      need,
      createdAt,
      cooldownUntil: createdAt + settings.cooldownHours * 3_600_000,
    };
    setState((prev) => ({ ideas: [...prev.ideas, idea] }));
    setDraft("");
  }

  function removeIdea(id: string): void {
    setState((prev) => ({ ideas: prev.ideas.filter((i) => i.id !== id) }));
  }

  function promote(idea: Idea): void {
    // 以存储快照为准：按钮禁用与重渲染之间还有一次点击的窗口
    if (getSnapshot().branches.some((b) => b.status === "active")) {
      toast.error(t("主线槽位已占用：先完成或冻结当前主线"));
      return;
    }
    const createdAt = Date.now();
    const branch: Branch = {
      id: createId(),
      title: idea.text.slice(0, LIMITS.title),
      kind: idea.kind,
      status: "active",
      blocker: "",
      nextAction: "",
      prompt: "",
      createdAt,
      updatedAt: createdAt,
      frozenAt: null,
      doneAt: null,
      records: [],
      details: {},
    };
    setState((prev) => ({
      branches: [...prev.branches, branch],
      ideas: prev.ideas.filter((i) => i.id !== idea.id),
    }));
    toast.success(t("已设为主线"));
  }

  function renderIdea(idea: Idea, dim: boolean) {
    const cooling = isCooling(idea, nowMs);
    return (
      <li key={idea.id} className="td-inset group flex items-start gap-2 rounded-xl px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className={`break-words text-xs leading-relaxed ${dim ? "text-muted-foreground/60" : "text-foreground"}`}>
            {idea.text}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
            <span>{tagLabel(settings.tags, idea.kind)}</span>
            {idea.need === "blocker" ? (
              <span className="rounded-full bg-primary/15 px-1.5 py-0.5 leading-none text-primary">
                {settings.needLabels.blocker}
              </span>
            ) : null}
            {cooling ? <span className="tabular-nums">{t("冷却中 · 剩 {h} 小时", { h: coolingHoursLeft(idea, nowMs) })}</span> : null}
          </p>
        </div>
        {!cooling ? (
          <button
            type="button"
            onClick={() => promote(idea)}
            disabled={hasActive}
            title={hasActive ? t("先完成或冻结当前主线") : undefined}
            className="td-btn shrink-0 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
          >
            {t("设为主线")}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => removeIdea(idea.id)}
          aria-label={t("删除「{text}」", { text: idea.text })}
          className="td-btn size-7 shrink-0 text-muted-foreground/70 hover:text-destructive"
        >
          <Trash2 className="size-3.5" />
        </button>
      </li>
    );
  }

  const summary =
    folded.length > 0
      ? t("待立项 {n} · 手痒 {m}", { n: ready.length, m: folded.length })
      : t("待立项 {n}", { n: ready.length });

  return (
    <section className="td-panel td-rise px-5 py-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="td-btn w-full justify-between gap-3 px-1 py-1 text-left"
      >
        <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Lightbulb className="size-4 text-muted-foreground" />
          {t("捕获箱")}
        </span>
        <span className="flex items-center gap-1 text-[11px] tabular-nums text-muted-foreground">
          {summary}
          {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </span>
      </button>

      {open ? (
        <div className="mt-2">
          <div className="td-inset flex items-center gap-2 rounded-xl px-3 py-2 focus-within:border-ring/60">
            <input
              value={draft}
              maxLength={LIMITS.idea}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  submit();
                }
              }}
              placeholder={t("只写一句话丢进来，现在不开新窗口")}
              aria-label={t("记一条新念头")}
              className="td-input text-sm"
            />
            <button
              type="button"
              onClick={submit}
              disabled={!draft.trim()}
              aria-label={t("记下")}
              className="td-btn size-7 shrink-0 bg-primary/90 text-primary-foreground hover:bg-primary disabled:pointer-events-none disabled:opacity-35"
            >
              <Plus className="size-4" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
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
            <span className="mx-1 text-muted-foreground/40">·</span>
            {(["blocker", "itch"] as IdeaNeed[]).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={need === n}
                onClick={() => setNeed(n)}
                className={`td-btn h-7 px-2.5 text-[11px] ${
                  need === n ? "bg-primary text-primary-foreground hover:bg-primary" : "td-inset text-muted-foreground hover:text-foreground"
                }`}
              >
                {settings.needLabels[n]}
              </button>
            ))}
          </div>

          {(() => {
            // 记念头时就告诉人：立项之后这条会按哪几个块推进
            const outline = templateOf(settings.templates, kind);
            if (outline.fields.length === 0) return null;
            return (
              <p className="mt-2 flex flex-wrap items-center gap-1.5 px-1 text-[11px] leading-relaxed text-muted-foreground/75">
                <span>{t("立项后按这几块推进：")}</span>
                {outline.fields.map((field) => (
                  <span key={field.id} className="rounded-full bg-muted/70 px-2 py-0.5 leading-none">
                    {fieldLabel(t, field)}
                  </span>
                ))}
              </p>
            );
          })()}

          {hasActive ? (
            <p className="mt-2 px-1 text-[11px] text-muted-foreground/80">
              {t("主线槽位已满：记下来的念头先待在这里，完成或冻结当前主线后才能立项。")}
            </p>
          ) : null}

          {ready.length > 0 ? (
            <ul className="td-scroll mt-2 flex max-h-[28vh] flex-col gap-2 overflow-y-auto pr-1">
              {ready.map((idea) => renderIdea(idea, false))}
            </ul>
          ) : null}

          {folded.length > 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-border/70 px-1.5 py-1">
              <button
                type="button"
                onClick={() => setShowFolded((v) => !v)}
                aria-expanded={showFolded}
                className="td-btn w-full justify-between px-1.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <span>{t("手痒 / 冷却中（{n}）", { n: folded.length })}</span>
                {showFolded ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
              </button>
              {showFolded ? (
                <ul className="td-scroll mt-1 flex max-h-[24vh] flex-col gap-1.5 overflow-y-auto pr-1">
                  {folded.map((idea) => renderIdea(idea, true))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {ideas.length === 0 ? (
            <p className="py-3 text-center text-[11px] leading-relaxed text-muted-foreground/75">
              {t("想到什么先记一句话，周末统一评审。")}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
