// 主区卡片板：一套 12 栏栅格 + 布局编辑（抓手拖动换位、切宽度、恢复默认）。
// 只吃顺序与宽度这类纯数据；卡片内容由装配层通过 renderCard 传进来，两边互不耦合。
import { type PointerEvent as ReactPointerEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, GripVertical, RotateCcw, Star } from "lucide-react";
import { toast } from "sonner";
import { getSnapshot, patchSettings } from "@/lib/storage";
import { CARD_LABEL, CARD_SPANS, defaultCards, moveCard, setCardSpan } from "@/lib/cards";
import type { CardId, CardLayout, CardSpan } from "@/lib/types";
import { useT } from "@/hooks/use-i18n";

/** Tailwind 只认完整类名，三种宽度写死在这里 */
const SPAN_CLASS: Record<CardSpan, string> = {
  5: "lg:col-span-5",
  7: "lg:col-span-7",
  12: "lg:col-span-12",
};

const SPAN_LABEL: Record<CardSpan, string> = { 5: "窄", 7: "宽", 12: "整行" };

/** 栅格一道栏间距，与下面 gap-6（1.5rem = 24px）一致 */
const CARD_GAP = 24;
/** 与 Tailwind 的 lg 断点一致：视口更窄时所有卡片单列纵向排 */
const DESKTOP_MIN_WIDTH = 1024;

type Slot = { x: number; y: number; w: number };

/**
 * 瀑布流排版：按「同宽度的卡片排进同一条竖道」来叠，而不是一行一行对齐。
 * 每条竖道自己往下长 —— 上一张结束后，下一张同宽的卡片直接贴上去，
 * 不会被旁边更高的卡片顶出空档（CSS Grid 的按行排版做不到这点）。
 * 整行卡片（12 栏）单独占一行，并把前后的竖道都收口。
 */
function packSlots(items: { id: string; span: number; h: number }[], totalWidth: number, desktop: boolean): { slots: Record<string, Slot>; bottom: number } {
  const slots: Record<string, Slot> = {};
  if (!desktop) {
    let y = 0;
    for (const item of items) {
      slots[item.id] = { x: 0, y, w: totalWidth };
      y += item.h + CARD_GAP;
    }
    let bottom = 0;
    for (const item of items) bottom = Math.max(bottom, slots[item.id].y + item.h);
    return { slots, bottom };
  }
  const unit = (totalWidth - CARD_GAP * 11) / 12;
  const widthOf = (span: number) => unit * span + CARD_GAP * (span - 1);
  type Lane = { span: number; start: number; y: number };
  let lanes: Lane[] = [];
  let nextTop = 0;
  const lanesBottom = () => lanes.reduce((max, lane) => Math.max(max, lane.y - CARD_GAP), 0);
  for (const item of items) {
    if (item.span >= 12) {
      if (lanes.length) {
        nextTop = lanesBottom() + CARD_GAP;
        lanes = [];
      }
      slots[item.id] = { x: 0, y: nextTop, w: totalWidth };
      nextTop += item.h + CARD_GAP;
      continue;
    }
    let lane = lanes.find((entry) => entry.span === item.span);
    if (!lane) {
      const used = lanes.reduce((sum, entry) => sum + entry.span, 0);
      if (lanes.length && used + item.span > 12) {
        nextTop = lanesBottom() + CARD_GAP;
        lanes = [];
      }
      lane = { span: item.span, start: lanes.reduce((sum, entry) => sum + entry.span, 0), y: nextTop };
      lanes.push(lane);
    }
    slots[item.id] = { x: lane.start * (unit + CARD_GAP), y: lane.y, w: widthOf(item.span) };
    lane.y += item.h + CARD_GAP;
  }
  let bottom = 0;
  for (const item of items) bottom = Math.max(bottom, slots[item.id].y + item.h);
  return { slots, bottom };
}

type Props = {
  cards: CardLayout[];
  /** 该卡片此刻是否显示。隐藏的卡片不占版面，但保留在顺序里，重新打开会回到原位 */
  shown: (id: CardId) => boolean;
  editMode: boolean;
  onExitEdit: () => void;
  renderCard: (id: CardId) => ReactNode;
};

type DragInfo = {
  id: CardId;
  /** 拖动开始时在可见序列里的位置 */
  index: number;
  rect: { left: number; top: number; width: number; height: number };
  /** 拖动开始时其余可见卡片的版面快照：落点位置只按这份快照算，拖动中的实时重排不会反过来影响判定 */
  lanes: LaneRect[];
  startX: number;
  startY: number;
  /** 指针当前落点（抽走被拖卡片之后的插入位置） */
  target: number;
};

type LaneRect = { top: number; bottom: number; midX: number };

export function CardBoard({ cards, shown, editMode, onExitEdit, renderCard }: Props) {
  const t = useT();
  const boardRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragInfo | null>(null);
  const [drag, setDrag] = useState<{ id: CardId; rect: DragInfo["rect"] } | null>(null);
  const [target, setTarget] = useState(0);

  const visible = cards.filter((card) => shown(card.id));
  const fromIndex = drag ? visible.findIndex((card) => card.id === drag.id) : -1;
  // 拖动中按「松手后的顺序」实时排布，卡片本体则浮在指针下面
  const order = drag && fromIndex >= 0 ? moveCard(visible, fromIndex, target) : visible;

  const [sizes, setSizes] = useState<{ width: number; heights: Record<string, number>; desktop: boolean }>({ width: 0, heights: {}, desktop: false });

  // 量每张卡的自然高度（宽度也是算出来的，所以先把外层宽度量下来）
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const width = board.clientWidth;
      const desktop = window.innerWidth >= DESKTOP_MIN_WIDTH;
      const heights: Record<string, number> = {};
      for (const node of board.querySelectorAll<HTMLElement>("[data-card-id]")) {
        heights[node.dataset.cardId ?? ""] = node.offsetHeight;
      }
      setSizes((prev) => {
        const keys = Object.keys(heights);
        const same =
          prev.width === width &&
          prev.desktop === desktop &&
          keys.length === Object.keys(prev.heights).length &&
          keys.every((key) => Math.abs((prev.heights[key] ?? -999) - heights[key]) < 1);
        return same ? prev : { width, heights, desktop };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    for (const node of board.querySelectorAll<HTMLElement>("[data-card-id]")) observer.observe(node);
    return () => observer.disconnect();
  });

  const packed =
    sizes.width > 0
      ? packSlots(order.map((card) => ({ id: card.id, span: card.span, h: sizes.heights[card.id] ?? 0 })), sizes.width, sizes.desktop)
      : null;

  /** 把可见序列里的新顺序写回 cards：隐藏卡片保持原来的绝对槽位，重新打开时还在原位 */
  function applyVisibleOrder(nextVisible: CardLayout[]): CardLayout[] {
    const next = cards.slice();
    let slot = 0;
    cards.forEach((card, index) => {
      if (!shown(card.id)) return;
      const moved = nextVisible[slot];
      slot += 1;
      if (moved) next[index] = moved;
    });
    return next;
  }

  /** 指针落点换算成插入位置：按卡片在文档里的先后，逐张判断指针是否已经越过它 */
  function targetIndexAt(x: number, y: number, lanes: LaneRect[]): number {
    let index = 0;
    for (const lane of lanes) {
      if (y < lane.top) break;
      if (y > lane.bottom) {
        index += 1;
        continue;
      }
      if (x > lane.midX) index += 1;
    }
    return index;
  }

  function commitOrder(id: CardId, index: number, to: number): void {
    patchSettings({ cards: applyVisibleOrder(moveCard(visible, index, to)) });
  }

  /** 抓手按下即开始拖动：卡片浮到指针下、原位置换成虚线占位，松手时落位 */
  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, id: CardId): void {
    if (!editMode || event.button !== 0) return;
    const item = event.currentTarget.closest("[data-card-id]") as HTMLElement | null;
    if (!item) return;
    const index = visible.findIndex((card) => card.id === id);
    if (index < 0) return;
    event.preventDefault();
    const box = item.getBoundingClientRect();
    // 版面快照排除被拖的卡片：插入位置就以「抽走它之后」的序列计
    const lanes: LaneRect[] = [];
    for (const node of boardRef.current?.querySelectorAll<HTMLElement>("[data-card-id]") ?? []) {
      if (node.dataset.cardId === id) continue;
      const lane = node.getBoundingClientRect();
      lanes.push({ top: lane.top, bottom: lane.bottom, midX: lane.left + lane.width / 2 });
    }
    const info: DragInfo = {
      id,
      index,
      rect: { left: box.left, top: box.top, width: box.width, height: box.height },
      lanes,
      startX: event.clientX,
      startY: event.clientY,
      target: index,
    };
    dragRef.current = info;
    setTarget(index);
    setDrag({ id, rect: info.rect });

    const move = (pointer: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      // 直接改 transform，避免每帧一次 React 渲染
      if (floatRef.current) {
        floatRef.current.style.transform = `translate3d(${pointer.clientX - current.startX}px, ${pointer.clientY - current.startY}px, 0)`;
      }
      const next = targetIndexAt(pointer.clientX, pointer.clientY, current.lanes);
      if (next !== current.target) {
        current.target = next;
        setTarget(next);
      }
    };
    const stop = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", abort);
      window.removeEventListener("keydown", onKey);
      const current = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (commit && current && current.target !== current.index) {
        commitOrder(current.id, current.index, current.target);
      }
    };
    const up = () => stop(true);
    const abort = () => stop(false);
    const onKey = (key: KeyboardEvent) => {
      if (key.key === "Escape") stop(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", abort);
    window.addEventListener("keydown", onKey);
  }

  function changeSpan(id: CardId, span: CardSpan): void {
    patchSettings({ cards: setCardSpan(cards, id, span) });
  }

  function nudge(id: CardId, delta: -1 | 1): void {
    const index = visible.findIndex((card) => card.id === id);
    const to = index + delta;
    if (index < 0 || to < 0 || to >= visible.length) return;
    patchSettings({ cards: applyVisibleOrder(moveCard(visible, index, to)) });
  }

  /** 「默认版式」以用户自己定下的那套为准（settings.cardsDefault），没设过才回到内置默认 */
  function defaultLayout(): CardLayout[] {
    const saved = getSnapshot().settings.cardsDefault;
    return saved.length > 0 ? saved : defaultCards();
  }

  function resetLayout(): void {
    patchSettings({ cards: defaultLayout() });
    toast.success(t("已恢复默认布局"));
  }

  /** 把当前这套顺序与宽度记成默认：以后「恢复默认布局」和新建配置都用它 */
  function saveAsDefault(): void {
    patchSettings({ cardsDefault: cards });
    toast.success(t("已设为默认版式"));
  }

  return (
    <div ref={boardRef} className="relative flex min-w-0 flex-1 flex-col gap-4">
      {editMode ? (
        <div className="sticky top-2 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/30 bg-card/90 px-4 py-2 text-xs shadow-lg backdrop-blur">
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <GripVertical className="size-3.5 text-primary" />
            {t("拖动卡片换位置")}
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={saveAsDefault} className="td-btn td-inset gap-1 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground" title={t("把现在这套顺序和宽度记成默认，以后「恢复默认布局」就回到它")}>
              <Star className="size-3" />
              {t("设为默认版式")}
            </button>
            <button type="button" onClick={resetLayout} className="td-btn td-inset gap-1 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground">
              <RotateCcw className="size-3" />
              {t("恢复默认布局")}
            </button>
            <button type="button" onClick={onExitEdit} className="td-btn td-inset gap-1 px-2 py-1 text-[11px] font-medium text-primary">
              <Check className="size-3" />
              {t("完成")}
            </button>
          </div>
        </div>
      ) : null}

      <div className={packed ? "relative w-full" : "grid grid-flow-row-dense grid-cols-1 items-start gap-6 lg:grid-cols-12"} style={packed ? { height: packed.bottom } : undefined}>
        {order.map((card) => {
          const position = visible.findIndex((entry) => entry.id === card.id);
          const slot = packed?.slots[card.id];
          if (drag && card.id === drag.id) {
            return (
              <div
                key={card.id}
                aria-hidden="true"
                className="min-w-0 rounded-3xl border-2 border-dashed border-primary/45 bg-primary/5"
                style={{ minHeight: drag.rect.height, ...(slot ? { position: "absolute", left: slot.x, top: slot.y, width: slot.w } : {}) }}
              />
            );
          }
          return (
            <div
              key={card.id}
              data-card-id={card.id}
              className={"min-w-0 " + (editMode ? "rounded-3xl ring-1 ring-primary/20 " : "") + (packed ? "" : SPAN_CLASS[card.span])}
              style={slot ? { position: "absolute", left: slot.x, top: slot.y, width: slot.w } : undefined}
            >
              {editMode ? (
                <div className="mb-1.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground select-none">
                  <button
                    type="button"
                    onPointerDown={(event) => startDrag(event, card.id)}
                    aria-label={t("拖动「{name}」", { name: t(CARD_LABEL[card.id]) })}
                    title={t("拖动卡片换位置")}
                    className="td-btn td-inset cursor-grab touch-none gap-1 px-1.5 py-0.5 text-[11px] text-muted-foreground active:cursor-grabbing"
                  >
                    <GripVertical className="size-3.5" />
                    {t(CARD_LABEL[card.id])}
                  </button>
                  <span className="ml-1">{t("宽度")}</span>
                  {CARD_SPANS.map((span) => (
                    <button
                      key={span}
                      type="button"
                      onClick={() => changeSpan(card.id, span)}
                      aria-pressed={card.span === span}
                      className={"td-btn td-inset px-1.5 py-0.5 text-[11px] " + (card.span === span ? "font-medium text-primary" : "text-muted-foreground hover:text-foreground")}
                    >
                      {t(SPAN_LABEL[span])}
                    </button>
                  ))}
                  <span className="ml-1 flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => nudge(card.id, -1)}
                      disabled={position <= 0}
                      aria-label={t("上移")}
                      className="td-btn td-inset size-6 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowUp className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudge(card.id, 1)}
                      disabled={position < 0 || position >= visible.length - 1}
                      aria-label={t("下移")}
                      className="td-btn td-inset size-6 text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ArrowDown className="size-3" />
                    </button>
                  </span>
                </div>
              ) : null}
              {renderCard(card.id)}
            </div>
          );
        })}
      </div>

      {drag ? (
        <div
          ref={floatRef}
          aria-hidden="true"
          className="pointer-events-none fixed z-50 origin-top-left opacity-95 drop-shadow-2xl"
          style={{ left: drag.rect.left, top: drag.rect.top, width: drag.rect.width, height: drag.rect.height }}
        >
          {renderCard(drag.id)}
        </div>
      ) : null}
    </div>
  );
}