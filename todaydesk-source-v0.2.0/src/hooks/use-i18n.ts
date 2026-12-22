import { useCallback } from "react";
import { translate, type Language, type TranslateVars } from "@/lib/i18n";
import { useAppState } from "@/lib/storage";

export type TFunc = (text: string, vars?: TranslateVars) => string;

export function useLanguage(): Language {
  return useAppState().settings.language;
}

/** 组件内使用：返回当前语言的翻译函数 */
export function useT(): TFunc {
  const lang = useLanguage();
  return useCallback((text: string, vars?: TranslateVars) => translate(lang, text, vars), [lang]);
}
