// 轻量国际化：以简体中文原文作为 key，缺失翻译时自动回退中文。
// 语言字典放在 src/locales 下，新增文案时只需在对应语言文件里补条目。
import en from "@/locales/en";
import fr from "@/locales/fr";
import de from "@/locales/de";
import es from "@/locales/es";
import ja from "@/locales/ja";
import ko from "@/locales/ko";
import zhTW from "@/locales/zh-TW";

export type Language = "zh-CN" | "zh-TW" | "en" | "ja" | "ko" | "fr" | "de" | "es";

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: "zh-CN", label: "简体中文" },
  { id: "zh-TW", label: "繁體中文" },
  { id: "en", label: "English" },
  { id: "ja", label: "日本語" },
  { id: "ko", label: "한국어" },
  { id: "fr", label: "Français" },
  { id: "de", label: "Deutsch" },
  { id: "es", label: "Español" },
];

const DICTIONARIES: Record<Exclude<Language, "zh-CN">, Record<string, string>> = {
  "zh-TW": zhTW,
  en,
  ja,
  ko,
  fr,
  de,
  es,
};

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && LANGUAGES.some((item) => item.id === value);
}

export type TranslateVars = Record<string, string | number>;

/** 取译文并替换 {name} 形式的占位符 */
export function translate(lang: Language, text: string, vars?: TranslateVars): string {
  const raw = lang === "zh-CN" ? text : (DICTIONARIES[lang]?.[text] ?? text);
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}
