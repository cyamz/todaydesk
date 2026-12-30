// 快捷翻译：两个框，在任意一边输入，另一边自动替换为译文。
// 默认左中文、右英文；可切换语言、互换方向，也可在语言下拉里添加更多语言。
// 翻译请求交给 lib/translation 的免费接口池，失败会自动换下一个接口。
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ArrowLeftRight, Check, ChevronDown, Copy, Languages, Loader2, Plus, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { patchSettings, useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";
import {
  DEFAULT_TRANSLATE_FROM,
  DEFAULT_TRANSLATE_TO,
  EXTRA_TRANSLATE_LANGS,
  MAX_TRANSLATE_INPUT,
  TRANSLATE_PROVIDERS,
  translateLangOptions,
  translateText,
  type TranslateProviderId,
} from "@/lib/translation";

type TextSide = "left" | "right";
type LangField = "from" | "to";

type Status =
  | { phase: "idle" }
  | { phase: "loading"; side: TextSide }
  | { phase: "done"; side: TextSide; providerId: TranslateProviderId; providerName: string }
  | { phase: "error"; side: TextSide };

const DEBOUNCE_MS = 350;
const LANGUAGE_DEBOUNCE_MS = 120;

export function TranslatePanel() {
  const t = useT();
  const { settings } = useAppState();
  const from = settings.translateFrom;
  const to = settings.translateTo;
  const extraLangs = settings.translateExtraLangs;

  const langOptions = useMemo(() => translateLangOptions(extraLangs), [extraLangs]);
  const providerNames = useMemo(() => TRANSLATE_PROVIDERS.map((provider) => provider.name).join(" · "), []);

  const [leftText, setLeftText] = useState("");
  const [rightText, setRightText] = useState("");
  const [status, setStatus] = useState<Status>({ phase: "idle" });
  const [addFor, setAddFor] = useState<LangField | null>(null);

  // 最新值镜像：防抖回调、翻译回调与切换语言时都从这里读，避免闭包里拿到旧文本
  const latest = useRef({ left: "", right: "", from, to });
  latest.current.from = from;
  latest.current.to = to;

  const timerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);
  const lastSideRef = useRef<TextSide>("left");
  const composingRef = useRef<TextSide | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  function clearTimer(): void {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function writeSide(side: TextSide, value: string): void {
    if (side === "left") {
      latest.current.left = value;
      setLeftText(value);
    } else {
      latest.current.right = value;
      setRightText(value);
    }
  }

  async function runTranslation(side: TextSide, exclude?: readonly TranslateProviderId[]): Promise<void> {
    clearTimer();
    abortRef.current?.abort();
    abortRef.current = null;
    const seq = ++seqRef.current;
    const current = latest.current;
    const input = (side === "left" ? current.left : current.right).trim();
    const outSide: TextSide = side === "left" ? "right" : "left";
    const source = side === "left" ? current.from : current.to;
    const target = side === "left" ? current.to : current.from;
    if (!input) {
      writeSide(outSide, "");
      setStatus({ phase: "idle" });
      return;
    }
    if (source === target) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus({ phase: "loading", side });
    try {
      const result = await translateText(input, source, target, { signal: controller.signal, exclude });
      if (seq !== seqRef.current) return;
      writeSide(outSide, result.text);
      setStatus({ phase: "done", side, providerId: result.providerId, providerName: result.providerName });
    } catch (error) {
      if (seq !== seqRef.current) return;
      if (error instanceof Error && error.name === "AbortError") return;
      writeSide(outSide, "");
      setStatus({ phase: "error", side });
    } finally {
      if (seq === seqRef.current) abortRef.current = null;
    }
  }

  function scheduleTranslation(side: TextSide, delay = DEBOUNCE_MS): void {
    clearTimer();
    const current = latest.current;
    const input = side === "left" ? current.left : current.right;
    if (!input.trim()) {
      seqRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      writeSide(side === "left" ? "right" : "left", "");
      setStatus({ phase: "idle" });
      return;
    }
    // 新输入到来时立刻废弃在途请求，避免旧译文晚到把新状态覆盖掉
    seqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void runTranslation(side);
    }, delay);
  }

  function handleChange(side: TextSide, value: string): void {
    lastSideRef.current = side;
    writeSide(side, value);
    if (composingRef.current === side) return;
    scheduleTranslation(side);
  }

  function handleCompositionStart(side: TextSide): void {
    composingRef.current = side;
  }

  function handleCompositionEnd(side: TextSide): void {
    if (composingRef.current === side) composingRef.current = null;
    if (lastSideRef.current === side) scheduleTranslation(side);
  }

  function handleKeyDown(side: TextSide, event: ReactKeyboardEvent<HTMLTextAreaElement>): void {
    if (event.nativeEvent.isComposing) return;
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void runTranslation(side);
    }
  }

  /** 选语言：如果和目标语言撞了，就把两边语言和两个框的内容一起互换 */
  function applyLanguage(field: LangField, code: string): void {
    if (!code || code === "__add__") return;
    const current = latest.current;
    let nextFrom = current.from;
    let nextTo = current.to;
    let nextLeft = current.left;
    let nextRight = current.right;
    let swapped = false;
    if (field === "from") {
      if (code === current.to && code !== current.from) {
        nextFrom = current.to;
        nextTo = current.from;
        nextLeft = current.right;
        nextRight = current.left;
        swapped = true;
      } else {
        nextFrom = code;
      }
    } else if (code === current.from && code !== current.to) {
      nextFrom = current.to;
      nextTo = current.from;
      nextLeft = current.right;
      nextRight = current.left;
      swapped = true;
    } else {
      nextTo = code;
    }
    if (nextFrom === nextTo) {
      nextFrom = DEFAULT_TRANSLATE_FROM;
      nextTo = DEFAULT_TRANSLATE_TO;
    }
    if (swapped) lastSideRef.current = lastSideRef.current === "left" ? "right" : "left";
    latest.current = { ...current, from: nextFrom, to: nextTo, left: nextLeft, right: nextRight };
    if (nextLeft !== current.left) setLeftText(nextLeft);
    if (nextRight !== current.right) setRightText(nextRight);
    patchSettings({ translateFrom: nextFrom, translateTo: nextTo });
    setAddFor(null);
    scheduleTranslation(lastSideRef.current, LANGUAGE_DEBOUNCE_MS);
  }

  function swapLanguages(): void {
    const current = latest.current;
    let nextFrom = current.to;
    let nextTo = current.from;
    if (nextFrom === nextTo) {
      nextFrom = DEFAULT_TRANSLATE_FROM;
      nextTo = DEFAULT_TRANSLATE_TO;
    }
    const nextLeft = current.right;
    const nextRight = current.left;
    lastSideRef.current = lastSideRef.current === "left" ? "right" : "left";
    latest.current = { ...current, from: nextFrom, to: nextTo, left: nextLeft, right: nextRight };
    setLeftText(nextLeft);
    setRightText(nextRight);
    patchSettings({ translateFrom: nextFrom, translateTo: nextTo });
    setAddFor(null);
    scheduleTranslation(lastSideRef.current, LANGUAGE_DEBOUNCE_MS);
  }

  function addLanguage(code: string): void {
    if (!extraLangs.includes(code)) patchSettings({ translateExtraLangs: [...extraLangs, code] });
    if (addFor) applyLanguage(addFor, code);
    else setAddFor(null);
  }

  function removeExtraLanguage(code: string): void {
    const nextExtra = extraLangs.filter((item) => item !== code);
    const current = latest.current;
    let nextFrom = current.from;
    let nextTo = current.to;
    if (nextFrom === code) nextFrom = DEFAULT_TRANSLATE_FROM;
    if (nextTo === code) nextTo = DEFAULT_TRANSLATE_TO;
    if (nextFrom === nextTo) nextTo = nextFrom === "en" ? "zh-CN" : "en";
    latest.current = { ...current, from: nextFrom, to: nextTo };
    patchSettings({ translateExtraLangs: nextExtra, translateFrom: nextFrom, translateTo: nextTo });
    scheduleTranslation(lastSideRef.current, LANGUAGE_DEBOUNCE_MS);
  }

  function clearAll(): void {
    clearTimer();
    seqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    composingRef.current = null;
    latest.current = { ...latest.current, left: "", right: "" };
    setLeftText("");
    setRightText("");
    setStatus({ phase: "idle" });
  }

  async function copyText(value: string): Promise<void> {
    if (!value.trim()) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("已复制"));
    } catch {
      toast.error(t("复制失败，请手动选中复制"));
    }
  }

  function retry(): void {
    if (status.phase === "done") {
      void runTranslation(lastSideRef.current, [status.providerId]);
    } else if (status.phase === "error") {
      void runTranslation(lastSideRef.current);
    }
  }

  const extraAdded = EXTRA_TRANSLATE_LANGS.filter((lang) => extraLangs.includes(lang.id));
  const extraAvailable = EXTRA_TRANSLATE_LANGS.filter((lang) => !extraLangs.includes(lang.id));
  const hasContent = Boolean(leftText || rightText);

  return (
    <section className="td-panel td-rise flex flex-col p-5">
      <header className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Languages className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold tracking-tight text-foreground">{t("快捷翻译")}</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={swapLanguages}
            aria-label={t("切换源语言与目标语言")}
            title={t("切换源语言与目标语言")}
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftRight className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={clearAll}
            disabled={!hasContent}
            aria-label={t("清空")}
            title={t("清空")}
            className="td-btn td-inset size-7 text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </header>

      <div className="td-translate-pair">
        {(["left", "right"] as const).map((side) => {
          const field: LangField = side === "left" ? "from" : "to";
          const langCode = side === "left" ? from : to;
          const value = side === "left" ? leftText : rightText;
          return (
            <div
              key={side}
              className="td-inset flex flex-col rounded-2xl px-3 py-2.5 focus-within:border-ring/60"
            >
              <div className="mb-1.5 flex items-center gap-1.5">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">{side === "left" ? t("源语言") : t("目标语言")}</span>
                  <select
                    value={langCode}
                    onChange={(event) => {
                      const next = event.target.value;
                      if (next === "__add__") setAddFor(field);
                      else applyLanguage(field, next);
                    }}
                    className="w-full cursor-pointer appearance-none truncate rounded-lg bg-transparent py-0.5 pr-5 text-xs font-medium text-foreground outline-none hover:text-foreground/80 focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    {langOptions.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.label}
                      </option>
                    ))}
                    <option value="__add__">＋ {t("添加语言")}</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-1 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
                </label>
                <button
                  type="button"
                  onClick={() => void copyText(value)}
                  disabled={!value.trim()}
                  aria-label={t("复制")}
                  title={t("复制")}
                  className="td-btn size-6 shrink-0 text-muted-foreground/70 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                >
                  <Copy className="size-3.5" />
                </button>
              </div>
              <textarea
                value={value}
                rows={4}
                maxLength={MAX_TRANSLATE_INPUT}
                spellCheck={false}
                onChange={(event) => handleChange(side, event.target.value)}
                onCompositionStart={() => handleCompositionStart(side)}
                onCompositionEnd={() => handleCompositionEnd(side)}
                onKeyDown={(event) => handleKeyDown(side, event)}
                placeholder={t("输入要翻译的内容")}
                aria-label={side === "left" ? t("源语言") : t("目标语言")}
                className="td-input td-scroll min-h-[6.5rem] resize-none text-sm leading-relaxed"
              />
            </div>
          );
        })}
      </div>

      {addFor ? (
        <div className="td-inset mt-2 rounded-2xl px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-foreground">{t("可添加的语言")}</p>
            <button
              type="button"
              onClick={() => setAddFor(null)}
              className="td-btn px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {t("收起")}
            </button>
          </div>
          {extraAvailable.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {extraAvailable.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => addLanguage(lang.id)}
                  className="td-btn td-inset gap-1 px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  <Plus className="size-3" />
                  {lang.label}
                </button>
              ))}
            </div>
          ) : null}
          {extraAdded.length > 0 ? (
            <>
              <p className="mt-2.5 text-[11px] font-medium text-foreground">{t("已添加的语言")}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {extraAdded.map((lang) => (
                  <span
                    key={lang.id}
                    className="td-inset inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] text-foreground"
                  >
                    {lang.label}
                    <button
                      type="button"
                      onClick={() => removeExtraLanguage(lang.id)}
                      aria-label={t("移除")}
                      title={t("移除")}
                      className="td-btn size-4 text-muted-foreground/70 hover:text-destructive"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      <footer className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          {status.phase === "loading" ? (
            <>
              <Loader2 className="size-3 shrink-0 animate-spin" />
              {t("正在翻译…")}
            </>
          ) : null}
          {status.phase === "done" ? (
            <>
              <Check className="size-3 shrink-0 text-emerald-500" />
              {t("由 {name} 翻译", { name: status.providerName })}
            </>
          ) : null}
          {status.phase === "error" ? (
            <span className="text-destructive">{t("翻译失败：免费接口暂时都不可用，请检查网络后再试。")}</span>
          ) : null}
          {status.phase === "idle" ? <span>{t("在任意一边输入，另一边自动翻译")}</span> : null}
        </span>
        <span className="flex items-center gap-1.5">
          {status.phase === "done" || status.phase === "error" ? (
            <button
              type="button"
              onClick={retry}
              className="td-btn gap-1 px-1 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className="size-3" />
              {status.phase === "done" ? t("换一个接口") : t("重试")}
            </button>
          ) : null}
          <span title={t("免费接口：{names}", { names: providerNames })} className="whitespace-nowrap">
            {t("{n} 个免费接口自动切换", { n: TRANSLATE_PROVIDERS.length })}
          </span>
        </span>
      </footer>
    </section>
  );
}
