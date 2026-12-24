// 指挥官手册抽屉：把心法、红线、复盘长期放在手边，平时隐身，乱了随时翻。
// 内容随整份状态一起导出备份并随 Chrome 账号同步，不单独维护一份存储。
import { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { createId, setState, useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";
import { LIMITS, PRINCIPLE_KINDS } from "@/lib/commander";
import type { PrincipleKind } from "@/lib/types";

const TAB_LABELS: Record<PrincipleKind, string> = {
  creed: "核心心法",
  redline: "绝对红线",
  review: "周期复盘",
};

const PLACEHOLDERS: Record<PrincipleKind, string> = {
  creed: "写一条提醒自己的短句",
  redline: "写一条「绝对不做」的事",
  review: "写一条复盘得到的结论",
};

export function CommanderDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { principles } = useAppState();
  const [tab, setTab] = useState<PrincipleKind>("creed");
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // 只在开关状态变化时清空草稿并聚焦；父组件重渲染不应把正在输入的内容抹掉
  useEffect(() => {
    if (!open) return;
    setDraft("");
    setEditingId(null);
    setEditDraft("");
    closeRef.current?.focus();
  }, [open]);

  const list = useMemo(() => principles.filter((p) => p.kind === tab), [principles, tab]);

  if (!open) return null;

  function add(): void {
    const text = draft.trim().slice(0, LIMITS.principle);
    if (!text) return;
    setState((prev) => ({
      principles: [...prev.principles, { id: createId(), kind: tab, text, createdAt: Date.now() }],
    }));
    setDraft("");
  }

  function remove(id: string): void {
    setState((prev) => ({ principles: prev.principles.filter((p) => p.id !== id) }));
  }

  /** 默认条目也能改：写回存储后就被当作自定义内容，不再套用默认译文 */
  function startEdit(id: string, text: string): void {
    setEditingId(id);
    setEditDraft(text);
  }

  function commitEdit(id: string): void {
    const text = editDraft.trim().slice(0, LIMITS.principle);
    if (text) {
      setState((prev) => ({
        principles: prev.principles.map((p) => (p.id === id && p.text !== text ? { ...p, text } : p)),
      }));
    }
    setEditingId(null);
    setEditDraft("");
  }

  function cancelEdit(): void {
    setEditingId(null);
    setEditDraft("");
  }

  return (
    <div className="fixed inset-0 z-50">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("指挥官手册")}
        className="td-panel absolute inset-y-3 right-3 flex w-full max-w-sm flex-col overflow-hidden rounded-3xl sm:inset-y-5 sm:right-5"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border/60 px-5 py-4">
          <h2 className="text-base font-semibold tracking-tight">{t("指挥官手册")}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("关闭手册")}
            className="td-btn size-8 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </header>

        <div role="tablist" aria-label={t("手册分类")} className="flex shrink-0 gap-1 border-b border-border/60 px-4 py-2">
          {PRINCIPLE_KINDS.map((k) => {
            const active = tab === k;
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(k);
                  setEditingId(null);
                  setEditDraft("");
                }}
                className={`flex-1 rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  active ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                }`}
              >
                {t(TAB_LABELS[k])}
              </button>
            );
          })}
        </div>

        <div className="td-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {list.length > 0 ? (
            <ol className="flex flex-col gap-2">
              {list.map((p, index) => (
                <li key={p.id} className="td-inset group flex items-start gap-2 rounded-xl px-3 py-2">
                  <span className="mt-0.5 shrink-0 text-[10px] tabular-nums text-muted-foreground/70">{index + 1}</span>
                  {editingId === p.id ? (
                    <input
                      autoFocus
                      value={editDraft}
                      maxLength={LIMITS.principle}
                      aria-label={t("编辑「{text}」", { text: t(p.text) })}
                      onFocus={(event) => event.currentTarget.select()}
                      onChange={(event) => setEditDraft(event.target.value)}
                      onBlur={() => commitEdit(p.id)}
                      onKeyDown={(event) => {
                        // 输入法组字时的回车是在选字，不能当成提交
                        if (event.nativeEvent.isComposing) return;
                        if (event.key === "Enter") {
                          event.preventDefault();
                          commitEdit(p.id);
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          cancelEdit();
                        }
                      }}
                      className="td-input min-w-0 flex-1 rounded-md border border-border/70 bg-background/50 px-2 py-0.5 text-xs leading-relaxed focus:border-ring/60"
                    />
                  ) : (
                    <>
                      {/* 默认心法有译文词条；用户自写内容原样显示 */}
                      <p
                        onDoubleClick={() => startEdit(p.id, p.text)}
                        title={t("双击编辑")}
                        className="min-w-0 flex-1 break-words text-xs leading-relaxed text-foreground"
                      >
                        {t(p.text)}
                      </p>
                      <button
                        type="button"
                        onClick={() => startEdit(p.id, p.text)}
                        aria-label={t("编辑「{text}」", { text: t(p.text) })}
                        className="td-btn size-6 shrink-0 text-muted-foreground/70 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(p.id)}
                        aria-label={t("删除「{text}」", { text: t(p.text) })}
                        className="td-btn size-6 shrink-0 text-muted-foreground/70 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-6 text-center text-xs leading-relaxed text-muted-foreground/80">{t("这一栏还是空的。")}</p>
          )}
        </div>

        <footer className="shrink-0 border-t border-border/60 px-5 py-3">
          <div className="td-inset flex items-center gap-2 rounded-xl px-3 py-2 focus-within:border-ring/60">
            <input
              value={draft}
              maxLength={LIMITS.principle}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  add();
                }
              }}
              placeholder={t(PLACEHOLDERS[tab])}
              aria-label={t("新增{t}", { t: t(TAB_LABELS[tab]) })}
              className="td-input text-xs"
            />
            <button
              type="button"
              onClick={add}
              disabled={!draft.trim()}
              aria-label={t("添加")}
              className="td-btn size-7 shrink-0 bg-primary/90 text-primary-foreground hover:bg-primary disabled:pointer-events-none disabled:opacity-35"
            >
              <Plus className="size-4" />
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground/75">
            {t("这里的条目随备份一起导出，并随 Chrome 账号同步。")}
          </p>
        </footer>
      </aside>
    </div>
  );
}
