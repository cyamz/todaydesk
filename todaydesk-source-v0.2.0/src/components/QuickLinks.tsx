// 快捷入口面板：容器与磁片子组件紧耦合写在同一文件内。
// 排序使用 HTML5 原生拖放（draggable + onDragStart + onDragOver(preventDefault) + onDrop），
// 不叠加 pointer capture，避免两套机制互相打断。
import { useEffect, useRef, useState } from "react";
import type { DragEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { Check, GripVertical, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { createId, isAllowedLinkUrl, setState, useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";
import type { QuickLink } from "@/lib/types";

const TILE_COLORS = [
  "oklch(0.72 0.16 40)",
  "oklch(0.68 0.14 200)",
  "oklch(0.70 0.15 150)",
  "oklch(0.68 0.17 320)",
  "oklch(0.72 0.14 70)",
  "oklch(0.66 0.15 260)",
];

/** 从 url 安全取 hostname；非法地址返回空串，交由首字母色块兜底 */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

/** 站点自己常见的图标路径，按顺序尝试 */
const ICON_PATHS = [
  "/favicon.ico",
  "/favicon.svg",
  "/favicon.png",
  "/favicon-32x32.png",
  "/apple-touch-icon.png",
  "/apple-touch-icon-precomposed.png",
];

/**
 * 图标候选顺序：
 * 1. 站点常见图标路径，直接向站点取；
 * 2. 扩展环境用 Chrome 内置的 _favicon 接口（manifest 已声明 favicon 权限），
 *    它能取到站点 <link rel="icon"> 里声明的任意路径，也能覆盖未直接暴露 /favicon.ico 的站点；
 * 3. 最后用第三方图标服务兜底，全部失败时回退首字母色块。
 */
function faviconCandidates(url: string): string[] {
  try {
    const { protocol, host } = new URL(url);
    if (!/^https?:$/.test(protocol)) return [];
    const list: string[] = ICON_PATHS.map((path) => `${protocol}//${host}${path}`);
    const runtime = typeof chrome !== "undefined" ? chrome.runtime : undefined;
    if (runtime?.getURL) {
      list.push(runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=64`));
    }
    list.push(`https://icons.duckduckgo.com/ip3/${host}.ico`);
    list.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`);
    return list;
  } catch {
    return [];
  }
}

/** 指针在格子的左半边还是右半边：决定插到这条磁贴的前面还是后面 */
function isAfterPointer(event: DragEvent<HTMLElement>): boolean {
  const rect = event.currentTarget.getBoundingClientRect();
  return event.clientX > rect.left + rect.width / 2;
}

/** 输入法组字时的回车是在选字，不能触发表单提交 */
function guardImeEnter(event: ReactKeyboardEvent<HTMLInputElement>): void {
  if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault();
}

/** 无协议头时补 https://，保证 window.open 拿到的是绝对地址 */
function normalizeUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
  return `https://${value}`;
}

function colorFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return TILE_COLORS[hash % TILE_COLORS.length];
}

/** 把 items[from] 移动，使它落在新数组的第 to 个位置（to 为移除前的插入位置，等于长度时表示放到末尾） */
function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from === to - 1 || from < 0 || from >= items.length) return items;
  const next = [...items];
  const [picked] = next.splice(from, 1);
  const target = to > from ? to - 1 : to;
  next.splice(Math.max(0, Math.min(next.length, target)), 0, picked);
  return next;
}

type LinkTileProps = {
  link: QuickLink;
  index: number;
  editing: boolean;
  isDragging: boolean;
  /** 拖动排序时，这条磁贴的哪一侧显示插入线 */
  lineSide: "left" | "right" | null;
  onDragStartTile: (id: string) => void;
  onDragOverTile: (index: number, after: boolean) => void;
  onDropTile: (index: number, after: boolean) => void;
  onDragEndTile: () => void;
  onEdit: (link: QuickLink) => void;
  onRemove: (id: string) => void;
};

function LinkTile({
  link,
  index,
  editing,
  isDragging,
  lineSide,
  onDragStartTile,
  onDragOverTile,
  onDropTile,
  onDragEndTile,
  onEdit,
  onRemove,
}: LinkTileProps) {
  const t = useT();
  const candidates = faviconCandidates(link.url);
  // 逐个尝试候选图标，全部失败（越界）时只剩首字母色块
  const [iconStep, setIconStep] = useState(0);
  const icon = candidates[iconStep];
  const host = hostOf(link.url);
  const initial = (link.title.trim()[0] ?? host[0] ?? "?").toUpperCase();

  return (
    <div className="group relative">
      {/* 放置指示线：画在将要插入的位置上，和实际落点一致 */}
      {lineSide === "left" ? <span className="absolute -left-1.5 top-1 bottom-1 w-0.5 rounded-full bg-primary/70" /> : null}
      {lineSide === "right" ? <span className="absolute -right-1.5 top-1 bottom-1 w-0.5 rounded-full bg-primary/70" /> : null}
      <a
        href={link.url}
        target="_blank"
        rel="noreferrer noopener"
        draggable={editing}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", link.id);
          e.dataTransfer.effectAllowed = "move";
          onDragStartTile(link.id);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          onDragOverTile(index, isAfterPointer(e));
        }}
        onDrop={(e) => {
          e.preventDefault();
          onDropTile(index, isAfterPointer(e));
        }}
        onDragEnd={onDragEndTile}
        onClick={(e) => {
          // 编辑态下点击磁贴打开编辑表单，不跳转
          if (editing) {
            e.preventDefault();
            onEdit(link);
            return;
          }
          // 扩展页里直接跳转 chrome:// 会被浏览器拦下，改交给 tabs 接口打开
          if (/^chrome:\/\//i.test(link.url) && typeof chrome !== "undefined" && chrome.tabs?.create) {
            e.preventDefault();
            chrome.tabs.create({ url: link.url });
          }
        }}
        title={editing ? t("编辑 {title}", { title: link.title }) : link.url}
        className={`td-inset flex h-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3.5 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-border ${
          isDragging ? "opacity-40" : ""
        }`}
      >
        {icon ? (
          <span className="relative flex size-7 shrink-0 items-center justify-center">
            <img
              src={icon}
              alt=""
              width={28}
              height={28}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setIconStep((step) => step + 1)}
              className="size-7 rounded-md object-contain"
            />
          </span>
        ) : (
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-[13px] font-semibold text-white"
            style={{ background: colorFor(link.id || link.title) }}
          >
            {initial}
          </span>
        )}
        <span className="line-clamp-1 w-full text-center text-xs leading-tight text-foreground/85">{link.title}</span>
      </a>

      {editing ? (
        <>
          <button
            type="button"
            aria-label={t("编辑 {title}", { title: link.title })}
            onClick={() => onEdit(link)}
            className="absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform hover:scale-110 active:scale-95"
          >
            <Pencil className="size-2.5" strokeWidth={3} />
          </button>
          <button
            type="button"
            aria-label={t("删除 {title}", { title: link.title })}
            onClick={() => onRemove(link.id)}
            className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-destructive text-white shadow-sm transition-transform hover:scale-110 active:scale-95"
          >
            <X className="size-3" strokeWidth={3} />
          </button>
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-1 left-1 text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100"
          >
            <GripVertical className="size-3" />
          </span>
        </>
      ) : null}
    </div>
  );
}

export function QuickLinks() {
  const t = useT();
  const { links } = useAppState();
  const items = links?.length ? links : [];
  const [editing, setEditing] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  /** 正在编辑的入口 id；为 null 表示当前表单在新增 */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  /** 插入位置（0…长度）：n 表示放在第 n 条磁贴的前面，等于长度时表示放到末尾 */
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const dragFrom = dragId ? items.findIndex((l) => l.id === dragId) : -1;
  // 放回自己原来的位置（自己前面或后面紧邻处）等于没动，不显示指示线
  const effectiveDrop =
    dragFrom >= 0 && dropIndex !== null && dropIndex !== dragFrom && dropIndex !== dragFrom + 1 ? dropIndex : null;

  /** 插入线画在哪：默认画在目标位置那条磁贴的左边；放到末尾时画在最后一条的右边 */
  function lineSide(index: number): "left" | "right" | null {
    if (dragId === null || index === dragFrom) return null;
    if (effectiveDrop === index) return "left";
    if (effectiveDrop === items.length && index === items.length - 1) return "right";
    return null;
  }

  useEffect(() => {
    if (formOpen) nameRef.current?.focus();
  }, [formOpen]);

  // Esc 关闭表单 / 退出编辑态
  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (formOpen) {
        closeForm();
        return;
      }
      setEditing(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing, formOpen]);

  function persist(next: QuickLink[]) {
    setState((prev) => ({ links: next, settings: prev.settings }));
  }

  /** after 为 true 表示插到第 index 条磁贴的后面 */
  function targetIndex(index: number, after: boolean): number {
    return index + (after ? 1 : 0);
  }

  function handleDrop(index: number, after: boolean): void {
    const from = dragFrom;
    const to = targetIndex(index, after);
    setDragId(null);
    setDropIndex(null);
    if (from < 0 || to === from || to === from + 1) return;
    persist(moveItem(items, from, to));
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setTitle("");
    setUrl("");
  }

  function openAddForm() {
    setEditingId(null);
    setTitle("");
    setUrl("");
    setFormOpen(true);
  }

  function openEditForm(link: QuickLink) {
    setEditingId(link.id);
    setTitle(link.title);
    setUrl(link.url);
    setFormOpen(true);
  }

  function handleSave() {
    const name = title.trim();
    const target = normalizeUrl(url);
    if (!name) {
      toast.error(t("请填写名称"));
      nameRef.current?.focus();
      return;
    }
    // 只收网页地址与 chrome:// 内置页面：与读取数据时的过滤保持一致，否则加了也会在下次加载时被丢掉
    if (!isAllowedLinkUrl(target) || !hostOf(target)) {
      toast.error(t("地址格式不正确，例如 github.com 或 https://example.com"));
      return;
    }
    if (items.some((l) => l.url === target && l.id !== editingId)) {
      toast.info(t("这个地址已经在快捷入口里了"));
      return;
    }
    if (editingId) {
      persist(items.map((l) => (l.id === editingId ? { ...l, title: name, url: target } : l)));
      toast.success(t("已更新「{name}」", { name }));
    } else {
      persist([...items, { id: createId(), title: name, url: target }]);
      toast.success(t("已添加「{name}」", { name }));
    }
    closeForm();
  }

  function handleRemove(id: string) {
    persist(items.filter((l) => l.id !== id));
  }

  return (
    <section className="td-panel td-rise p-5">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium tracking-wide text-foreground">
          {t("快捷入口")}
          <span className="ml-2 text-xs font-normal text-muted-foreground">{t("{n} 个", { n: items.length })}</span>
        </h2>
        <button
          type="button"
          onClick={() => {
            const next = !editing;
            setEditing(next);
            if (!next) closeForm();
          }}
          className="td-btn td-inset h-7 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
        >
          {editing ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
          {editing ? t("完成") : t("添加")}
        </button>
      </header>

      {items.length === 0 && !editing ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("还没有入口，点右上角添加")}</p>
      ) : (
        <div className="grid auto-rows-fr grid-cols-3 gap-2.5 sm:grid-cols-4">
          {items.map((link, index) => (
            <LinkTile
              key={`${link.id}:${link.url}`}
              link={link}
              index={index}
              editing={editing}
              isDragging={index === dragFrom}
              lineSide={lineSide(index)}
              onDragStartTile={setDragId}
              onDragOverTile={(index, after) => setDropIndex(targetIndex(index, after))}
              onDropTile={handleDrop}
              onDragEndTile={() => {
                setDragId(null);
                setDropIndex(null);
              }}
              onEdit={openEditForm}
              onRemove={handleRemove}
            />
          ))}

          {editing && !formOpen ? (
            <button
              type="button"
              onClick={openAddForm}
              className="td-inset flex h-full flex-col items-center justify-center gap-1.5 rounded-2xl border-dashed p-2 py-3.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <Plus className="size-5" />
              <span className="text-xs leading-tight">{t("新增")}</span>
            </button>
          ) : null}
        </div>
      )}

      {editing && formOpen ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          className="td-inset mt-2.5 flex flex-wrap items-center gap-2 rounded-2xl p-2.5"
        >
          <input
            ref={nameRef}
            value={title}
            aria-label={t("入口名称")}
            onChange={(e) => setTitle(e.target.value)}
            // 输入法组字时的回车是在选字，不能触发提交
            onKeyDown={guardImeEnter}
            placeholder={t("名称，如 邮箱")}
            maxLength={20}
            className="td-input h-9 min-w-[120px] flex-1 rounded-lg px-2.5 text-sm"
          />
          <input
            value={url}
            aria-label={t("入口地址")}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={guardImeEnter}
            placeholder={t("地址，如 mail.google.com")}
            maxLength={300}
            className="td-input h-9 min-w-[160px] flex-[2] rounded-lg px-2.5 text-sm"
          />
          <button
            type="submit"
            className="td-btn h-9 bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            {t("保存")}
          </button>
          <button
            type="button"
            onClick={closeForm}
            className="td-btn h-9 px-2.5 text-xs text-muted-foreground"
          >
            {t("取消")}
          </button>
        </form>
      ) : null}

      {editing ? (
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground/80">
          {t("拖动磁贴可调整顺序，点击磁贴或左上角铅笔可编辑，右上角 × 删除；非编辑状态下点击磁贴直接打开网站。")}
        </p>
      ) : null}
    </section>
  );
}
