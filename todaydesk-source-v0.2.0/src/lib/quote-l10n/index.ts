import type { Language } from "../i18n";
import type { Quote } from "../quote-sources";
import { buildPoetryDetails } from "../poetry-details";
import type { LocalizedQuoteEntry } from "./types";
import zhCN from "./zh-CN";
import zhTW from "./zh-TW";
import en from "./en";
import ja from "./ja";
import ko from "./ko";
import fr from "./fr";
import de from "./de";
import es from "./es";

export type { LocalizedQuoteEntry };

const MAPS: Record<Language, Record<string, LocalizedQuoteEntry>> = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  en,
  ja,
  ko,
  fr,
  de,
  es,
};

/**
 * 把内置人工精选摘句翻译/解读到当前界面语言。
 * 古诗词等未收录条目保持原文；若界面语言与摘句同语言则隐藏多余译文。
 */
export function localizeBuiltinQuote(quote: Quote, language: Language): Quote {
  if (quote.source !== "builtin") return quote;
  const entry = MAPS[language]?.[`${quote.lang}:${quote.text}`];
  if (!entry) {
    const sameLanguage =
      quote.lang === language || (language === "zh-TW" && quote.lang === "zh");
    // 精选古诗词的逐篇创作背景来自 poetry-backgrounds.ts，作者生平与相关故事按诗人档案离线生成当前语言详情
    const generated =
      quote.lang === "zh" && quote.author && quote.title
        ? buildPoetryDetails(
            quote.text,
            quote.author,
            quote.title,
            quote.dynasty ?? "",
            language,
          )
        : undefined;
    return {
      ...quote,
      translation: sameLanguage && quote.translation ? undefined : quote.translation,
      details: generated ?? quote.details,
    };
  }
  return {
    ...quote,
    translation: entry.translation,
    details: entry.details ?? quote.details,
  };
}
