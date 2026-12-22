import type { QuoteDetails } from "../builtin-curated";

/**
 * 单条内置金句在某一界面语言下的呈现内容。
 * translation 为目标语言的译文；当目标语言与摘句语言相同时留空。
 * details 为按目标语言本地化后的作者生平、解析、背景与故事。
 */
export type LocalizedQuoteEntry = {
  translation?: string;
  details?: QuoteDetails;
};
