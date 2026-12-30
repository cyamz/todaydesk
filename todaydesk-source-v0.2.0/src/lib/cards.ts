// 主区卡片布局的纯数据规则：顺序、宽度（12 栏栅格里的占位）与旧数据的兜底。
// 拖动交互在 components/CardBoard，持久化走 settings.cards（本机 + Chrome 账号同步）。
import type { CardId, CardLayout, CardSpan } from "./types";

/** 卡片集合。顺序即默认阅读顺序：看完主线接快捷入口，接着是今天的待办与随手记，最后收尾 */
export const CARD_IDS: CardId[] = [
  "status",
  "spotlight",
  "links",
  "translate",
  "todo",
  "capture",
  "timer",
  "calendar",
  "review",
];

/** 三种可选宽度：窄 5 栏、宽 7 栏、整行 12 栏 */
export const CARD_SPANS: CardSpan[] = [5, 7, 12];

/**
 * 默认版式：主线（宽）+ 快捷入口（窄），快捷翻译（整行），今日待办（窄）+ 捕获箱（窄）+ 专注计时（窄），
 * 最后收在日历（宽）+ 每周总结（宽）。
 * 每一行都正好填满 12 栏，所以既不会有整行卡片孤零零占一行，右边也不会留出半截空档。
 */
export const DEFAULT_CARD_SPAN: Record<CardId, CardSpan> = {
  status: 12,
  spotlight: 7,
  links: 5,
  translate: 12,
  todo: 5,
  capture: 5,
  timer: 5,
  calendar: 7,
  review: 7,
};

/** 历史默认版式：用户没动过布局时，升级后跟着换成新默认；自己摆过的顺序一律不动 */
const LEGACY_LAYOUTS: CardLayout[][] = [
  // 上一版默认版式 + 升级时自动补在末尾的快捷翻译：老用户没自己摆过布局，就换成把翻译放在快捷入口下面的新默认
  [
    { id: "status", span: 12 },
    { id: "spotlight", span: 7 },
    { id: "links", span: 5 },
    { id: "todo", span: 5 },
    { id: "capture", span: 5 },
    { id: "timer", span: 5 },
    { id: "calendar", span: 7 },
    { id: "review", span: 7 },
    { id: "translate", span: 12 },
  ],
  // v0：早期版本的版式（快捷入口和待办各占整行），老备份导入后也跟着换成新默认
  [
    { id: "status", span: 12 },
    { id: "links", span: 12 },
    { id: "todo", span: 5 },
    { id: "spotlight", span: 7 },
    { id: "timer", span: 5 },
    { id: "calendar", span: 7 },
    { id: "review", span: 5 },
    { id: "capture", span: 12 },
    { id: "translate", span: 12 },
  ],
  // v2：整行卡片孤零零占一行、右边留半截空档，看着像挖了个洞
  [
    { id: "status", span: 12 },
    { id: "spotlight", span: 7 },
    { id: "capture", span: 5 },
    { id: "todo", span: 5 },
    { id: "links", span: 7 },
    { id: "timer", span: 5 },
    { id: "calendar", span: 7 },
    { id: "review", span: 12 },
    { id: "translate", span: 12 },
  ],
  // v1：最初的两列写死版式
  [
    { id: "status", span: 12 },
    { id: "spotlight", span: 7 },
    { id: "todo", span: 5 },
    { id: "links", span: 7 },
    { id: "timer", span: 5 },
    { id: "calendar", span: 7 },
    { id: "review", span: 5 },
    { id: "capture", span: 12 },
    { id: "translate", span: 12 },
  ],
];

function isLegacyDefault(cards: CardLayout[]): boolean {
  return LEGACY_LAYOUTS.some(
    (legacy) =>
      legacy.length === cards.length &&
      cards.every((card, index) => card.id === legacy[index]?.id && card.span === legacy[index]?.span),
  );
}

/** 卡片名直接用中文原文当 i18n key */
export const CARD_LABEL: Record<CardId, string> = {
  status: "状态带",
  spotlight: "当前的唯一主线",
  links: "快捷入口",
  translate: "快捷翻译",
  calendar: "日历",
  todo: "今日待办",
  timer: "专注计时",
  review: "每周总结",
  capture: "捕获箱",
};

export function defaultCards(): CardLayout[] {
  return CARD_IDS.map((id) => ({ id, span: DEFAULT_CARD_SPAN[id] }));
}

function isCardId(value: unknown): value is CardId {
  return typeof value === "string" && (CARD_IDS as string[]).includes(value);
}

function isCardSpan(value: unknown): value is CardSpan {
  return value === 5 || value === 7 || value === 12;
}

/** 兼容旧数据：只认认识的卡片，去掉重复项，非法宽度退回默认；版本新增的卡片补在末尾，不动用户已有顺序 */
export function normalizeCards(raw: unknown): CardLayout[] {
  const seen = new Set<CardId>();
  const cards: CardLayout[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const id = (item as { id?: unknown } | null)?.id;
      if (!isCardId(id) || seen.has(id)) continue;
      const span = (item as { span?: unknown }).span;
      seen.add(id);
      cards.push({ id, span: isCardSpan(span) ? span : DEFAULT_CARD_SPAN[id] });
    }
  }
  for (const id of CARD_IDS) {
    if (!seen.has(id)) cards.push({ id, span: DEFAULT_CARD_SPAN[id] });
  }
  return isLegacyDefault(cards) ? defaultCards() : cards;
}

/** 只改宽度 */
export function setCardSpan(cards: CardLayout[], id: CardId, span: CardSpan): CardLayout[] {
  return cards.map((card) => (card.id === id ? { ...card, span } : card));
}

/** 把 from 位置的卡片移到 to；to 以「抽走这一张之后」的序列计 */
export function moveCard(cards: CardLayout[], from: number, to: number): CardLayout[] {
  if (from < 0 || from >= cards.length || from === to) return cards;
  const next = cards.slice();
  const [card] = next.splice(from, 1);
  if (!card) return cards;
  next.splice(Math.max(0, Math.min(to, next.length)), 0, card);
  return next;
}

/** 和相邻卡片换位（编辑模式的 ▲▼ 按钮用，也照顾键盘操作） */
export function nudgeCard(cards: CardLayout[], id: CardId, delta: -1 | 1): CardLayout[] {
  const from = cards.findIndex((card) => card.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= cards.length) return cards;
  return moveCard(cards, from, to);
}
