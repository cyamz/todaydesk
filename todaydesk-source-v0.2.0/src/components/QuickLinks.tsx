// 快捷入口面板：容器与磁片子组件紧耦合写在同一文件内。
// 排序使用 HTML5 原生拖放（draggable + onDragStart + onDragOver(preventDefault) + onDrop），
// 不叠加 pointer capture，避免两套机制互相打断。
import { useEffect, useRef, useState } from "react";
import type { DragEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { Check, GripVertical, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { createId, setState, useAppState } from "@/lib/storage";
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

/** 站点自己的 /favicon.ico。直接向站点取，不经过任何第三方图标服务；取不到就回退为首字母色块 */
function faviconUrl(url: string): string {
  try {
    const { protocol, host } = new URL(url);
    return /^https?:$/.test(protocol) ? `${protocol}//${host}/favicon.ico` : "";
  } catch {
    return "";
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
  onRemove,
}: LinkTileProps) {
  const [iconFailed, setIconFailed] = useState(false);
  const host = hostOf(link.url);
  const icon = faviconUrl(link.url);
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
          // 编辑态下点击磁贴只做选中/拖拽准备，不跳转
          if (editing) e.preventDefault();
        }}
        title={link.url}
        className={`td-inset flex h-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3.5 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-border ${
          isDragging ? "opacity-40" : ""
        }`}
      >
        {icon && !iconFailed ? (
          <span className="relative block size-7 shrink-0">
            {/* 首字母色块始终作为底：图标挂起或失败时不会只剩空白 */}
            <span
              aria-hidden
              className="absolute inset-0 flex items-center justify-center rounded-md text-[13px] font-semibold text-white"
              style={{ background: colorFor(link.id || link.title) }}
            >
              {initial}
            </span>
            <img
              src={icon}
              alt=""
              width={28}
              height={28}
              loading="lazy"
              onError={() => setIconFailed(true)}
              className="absolute inset-0 size-7 rounded-md object-contain"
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
            aria-label={`删除 ${link.title}`}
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
  const { links } = useAppState();
  const items = links?.length ? links : [];
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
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
    if (adding) nameRef.current?.focus();
  }, [adding]);

  // Esc 关闭新增表单 / 退出编辑态
  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (adding) {
        setAdding(false);
        setTitle("");
        setUrl("");
        return;
      }
      setEditing(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing, adding]);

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

  function handleAdd() {
    const name = title.trim();
    const target = normalizeUrl(url);
    if (!name) {
      toast.error("请填写名称");
      nameRef.current?.focus();
      return;
    }
    // 只收网页地址：与读取数据时的过滤保持一致，否则加了也会在下次加载时被丢掉
    if (!/^https?:\/\//i.test(target) || !hostOf(target)) {
      toast.error("地址格式不正确，例如 github.com 或 https://example.com");
      return;
    }
    if (items.some((l) => l.url === target)) {
      toast.info("这个地址已经在快捷入口里了");
      return;
    }
    persist([...items, { id: createId(), title: name, url: target }]);
    setTitle("");
    setUrl("");
    setAdding(false);
    toast.success(`已添加「${name}」`);
  }

  function handleRemove(id: string) {
    persist(items.filter((l) => l.id !== id));
  }

  return (
    <section className="td-panel td-rise p-5">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium tracking-wide text-foreground">
          快捷入口
          <span className="ml-2 text-xs font-normal text-muted-foreground">{items.length} 个</span>
        </h2>
        <button
          type="button"
          onClick={() => {
            const next = !editing;
            setEditing(next);
            if (!next) {
              setAdding(false);
              setTitle("");
              setUrl("");
            }
          }}
          className="td-btn td-inset h-7 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
        >
          {editing ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
          {editing ? "完成" : "添加"}
        </button>
      </header>

      {items.length === 0 && !editing ? (
        <p className="py-6 text-center text-sm text-muted-foreground">还没有入口，点右上角添加</p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {items.map((link, index) => (
            <LinkTile
              key={link.id}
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
              onRemove={handleRemove}
            />
          ))}

          {editing ? (
            adding ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAdd();
                }}
                className="td-inset col-span-full flex flex-wrap items-center gap-2 rounded-2xl p-2.5"
              >
                <input
                  ref={nameRef}
                  value={title}
                  aria-label="入口名称"
                  onChange={(e) => setTitle(e.target.value)}
                  // 输入法组字时的回车是在选字，不能触发提交
                  onKeyDown={guardImeEnter}
                  placeholder="名称，如 邮箱"
                  maxLength={20}
                  className="td-input h-9 min-w-[120px] flex-1 rounded-lg px-2.5 text-sm"
                />
                <input
                  value={url}
                  aria-label="入口地址"
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={guardImeEnter}
                  placeholder="地址，如 mail.google.com"
                  maxLength={300}
                  className="td-input h-9 min-w-[160px] flex-[2] rounded-lg px-2.5 text-sm"
                />
                <button
                  type="submit"
                  className="td-btn h-9 bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  保存
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdding(false);
                    setTitle("");
                    setUrl("");
                  }}
                  className="td-btn h-9 px-2.5 text-xs text-muted-foreground"
                >
                  取消
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="td-inset flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-dashed text-muted-foreground transition-colors hover:text-foreground"
              >
                <Plus className="size-5" />
                <span className="text-xs">新增</span>
              </button>
            )
          ) : null}
        </div>
      )}

      {editing ? (
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground/80">
          拖动磁贴可调整顺序，右上角 × 删除；非编辑状态下点击磁贴直接打开网站。
        </p>
      ) : null}
    </section>
  );
}
