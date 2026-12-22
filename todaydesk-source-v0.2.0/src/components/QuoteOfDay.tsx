/**
 * 页眉的每日一句：安静地放在时钟右侧，不抢主区的注意力。
 * 内容来自 lib/quote-sources；切换来源、换一句都在设置面板完成。
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { getQuoteSource, quoteCredit, quoteLangLabel } from "@/lib/quote-sources";
import { loadQuote, setBuiltinQuote, useQuoteLoadState } from "@/lib/quote-subscription";
import { localizeBuiltinQuote } from "@/lib/quote-l10n";
import { useAppState } from "@/lib/storage";
import { useT } from "@/hooks/use-i18n";

export function QuoteOfDay({ className = "" }: { className?: string }) {
  const { quote, settings } = useAppState();
  const t = useT();
  const load = useQuoteLoadState();
  const source = getQuoteSource(settings.quoteSource);
  const rawQuote = quote && quote.source === settings.quoteSource ? quote : null;
  const activeQuote = rawQuote ? localizeBuiltinQuote(rawQuote, settings.language) : null;
  const busy = load.loading && load.source === settings.quoteSource;
  const refreshable = source?.refreshable ?? false;
  const [dense, setDense] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const quoteTextRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!detailOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDetailOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailOpen]);

  const isLatinQuote =
    !!activeQuote &&
    (activeQuote.lang === "en" ||
      activeQuote.lang === "fr" ||
      activeQuote.lang === "de" ||
      activeQuote.lang === "es");

  // 拉丁字母长句会在窄一档的列宽里折成三行；此时把字号收小一档，
  // 避免整块内容变高、把上方的标题行往上顶。按真实行数判断，不按字数猜。
  useLayoutEffect(() => {
    const el = quoteTextRef.current;
    if (!el || !isLatinQuote) {
      setDense(false);
      return;
    }
    const measure = () => {
      const hadDense = el.classList.contains("td-quote--dense");
      if (hadDense) el.classList.remove("td-quote--dense");
      const range = document.createRange();
      range.selectNodeContents(el);
      const tops = new Set(
        Array.from(range.getClientRects())
          .filter((rect) => rect.width > 0)
          .map((rect) => Math.round(rect.top)),
      );
      if (hadDense) el.classList.add("td-quote--dense");
      setDense(tops.size >= 3);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeQuote?.text, activeQuote?.lang, isLatinQuote]);

  const refresh = () => {
    if (busy) return;
    void loadQuote(settings.quoteSource, { fresh: true, excludeText: activeQuote?.text });
  };

  const credit = activeQuote ? quoteCredit(activeQuote) : "";
  const hoverTranslation =
    activeQuote?.source === "builtin" &&
    activeQuote.translation &&
    activeQuote.lang !== settings.language
      ? activeQuote.translation
      : null;

  return (
    <section
      aria-label={t("每日一句")}
      aria-live="polite"
      // 句子区恢复原来的贴底：和时钟共享一行，短句往下靠；整个区固定和时钟同高，换句不带动下方
      className={`flex min-w-0 flex-col gap-2.5 lg:min-h-[9.33rem] ${className}`}
    >
      <header className="flex items-center gap-2 text-[10px] tracking-[0.2em] text-muted-foreground lg:justify-end">
        <span>{t("每日一句")}</span>
        <span className="size-0.5 rounded-full bg-current opacity-50" />
        <span className="tracking-normal">{source ? t(source.name) : t("内置摘句")}</span>
        {refreshable ? (
          <button
            type="button"
            onClick={refresh}
            disabled={busy}
            aria-label={t("换一句")}
            title={t("换一句")}
            className="-mr-1 ml-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground disabled:opacity-40"
          >
            <RefreshCw className={`size-3.5 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} />
          </button>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-col lg:flex-1 lg:justify-end">
        {activeQuote ? (
          <figure className="flex min-w-0 flex-col gap-1.5 lg:items-end">
            <blockquote
              className={`min-w-0 cursor-pointer ${hoverTranslation ? "td-quote-hover" : ""}`}
              tabIndex={0}
              role="button"
              aria-label={t("点击查看金句详情")}
              aria-describedby={hoverTranslation ? "quote-translation-tip" : undefined}
              title={t("点击查看金句详情")}
              onClick={() => setDetailOpen(true)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setDetailOpen(true);
                }
              }}
            >
              <p
                ref={quoteTextRef}
                className={`td-quote ${isLatinQuote ? "td-quote-en" : ""} ${dense ? "td-quote--dense" : ""}`}
                data-dense={dense ? "true" : undefined}
              >
                “{activeQuote.text}”
              </p>
              {hoverTranslation ? (
                <span id="quote-translation-tip" role="tooltip" className="td-quote-translation">
                  <span className="td-quote-translation-label">
                    {t("译文")}
                    {activeQuote.author ? (
                      <span className="td-quote-translation-author">{t("作者：{author}", { author: activeQuote.author })}</span>
                    ) : null}
                  </span>
                  <span className="td-quote-translation-text">{hoverTranslation}</span>
                </span>
              ) : null}
            </blockquote>
            {activeQuote.translation && !hoverTranslation ? (
              <p
                className="line-clamp-1 max-w-[34rem] text-xs leading-relaxed text-muted-foreground"
                title={activeQuote.translation}
              >
                {activeQuote.translation}
              </p>
            ) : null}
            <figcaption className="flex min-w-0 max-w-full items-center gap-1.5 text-[11px] text-muted-foreground/85">
              <span className="h-px w-4 shrink-0 bg-current opacity-40" aria-hidden="true" />
              {activeQuote.link ? (
                <a
                  href={activeQuote.link}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate underline-offset-2 hover:text-foreground hover:underline"
                  title={credit}
                >
                  {credit}
                </a>
              ) : (
                <span className="truncate" title={credit}>
                  {credit}
                </span>
              )}
              {hoverTranslation ? (
                <span className="shrink-0 text-muted-foreground/55">{t("· 悬停看译文")}</span>
              ) : null}
            </figcaption>
          </figure>
        ) : load.error ? (
          <div className="flex flex-col gap-2">
            <p className="max-w-[30rem] text-xs leading-relaxed text-muted-foreground">{t(load.error)}</p>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={refresh}
                className="text-foreground underline decoration-current/30 underline-offset-4 hover:decoration-current"
              >
                {t("重试")}
              </button>
              <button
                type="button"
                onClick={setBuiltinQuote}
                className="text-muted-foreground underline decoration-current/30 underline-offset-4 hover:text-foreground"
              >
                {t("改用内置摘句")}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 py-1" aria-hidden="true">
            <span className="h-3.5 w-2/3 animate-pulse rounded-full bg-muted-foreground/15 motion-reduce:animate-none" />
            <span className="h-3.5 w-1/2 animate-pulse rounded-full bg-muted-foreground/10 motion-reduce:animate-none" />
            <span className="mt-1 h-2.5 w-24 animate-pulse rounded-full bg-muted-foreground/10 motion-reduce:animate-none" />
          </div>
        )}
      </div>

      {detailOpen && activeQuote ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-start p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={t("金句详情")}
        >
          <div
            aria-hidden="true"
            onClick={() => setDetailOpen(false)}
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
          />
          <div className="td-panel td-scroll relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto p-6 shadow-2xl">
            <header className="mb-4 flex items-start justify-between gap-4">
              <div className="flex items-center gap-2 text-[11px] tracking-[0.18em] text-muted-foreground">
                <span>{t("金句详情")}</span>
                <span className="size-0.5 rounded-full bg-current opacity-50" />
                <span className="tracking-normal">
                  {source ? t(source.name) : t("内置摘句")}
                  {" · "}
                  {quoteLangLabel(activeQuote.lang, t)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label={t("关闭")}
                className="td-btn -mr-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </header>

            <blockquote className="flex flex-col gap-2">
              <p
                className={`td-quote ${isLatinQuote ? "td-quote-en" : ""}`}
              >
                “{activeQuote.text}”
              </p>
              {activeQuote.translation ? (
                <p className="text-xs leading-relaxed text-muted-foreground">{activeQuote.translation}</p>
              ) : null}
              <footer className="text-[11px] text-muted-foreground/85">
                {[activeQuote.dynasty, activeQuote.author, activeQuote.title ? `《${activeQuote.title}》` : ""]
                  .filter(Boolean)
                  .join(" · ") || credit}
              </footer>
            </blockquote>

            <div className="mt-5 flex flex-col gap-4 border-t border-border/50 pt-4">
              {activeQuote.details?.authorBio ? (
                <section className="flex flex-col gap-1">
                  <h3 className="text-xs font-semibold text-foreground">{t("作者生平")}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{activeQuote.details.authorBio}</p>
                </section>
              ) : null}
              {activeQuote.details?.analysis ? (
                <section className="flex flex-col gap-1">
                  <h3 className="text-xs font-semibold text-foreground">{t("金句解析")}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{activeQuote.details.analysis}</p>
                </section>
              ) : null}
              {activeQuote.details?.background ||
              activeQuote.details?.createdAt ||
              activeQuote.details?.poetAge ? (
                <section className="flex flex-col gap-1">
                  <h3 className="text-xs font-semibold text-foreground">{t("背景介绍")}</h3>
                  {activeQuote.details?.createdAt || activeQuote.details?.poetAge ? (
                    <div className="flex flex-wrap gap-1.5 text-[11px] leading-none text-muted-foreground">
                      {activeQuote.details?.createdAt ? (
                        <span className="rounded-full border border-border/60 bg-foreground/5 px-2 py-1">
                          {t("创作时间")} · {activeQuote.details.createdAt}
                        </span>
                      ) : null}
                      {activeQuote.details?.poetAge ? (
                        <span className="rounded-full border border-border/60 bg-foreground/5 px-2 py-1">
                          {t("诗人当时")} · {activeQuote.details.poetAge}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {activeQuote.details?.background ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {activeQuote.details.background}
                    </p>
                  ) : null}
                </section>
              ) : null}
              {activeQuote.details?.story ? (
                <section className="flex flex-col gap-1">
                  <h3 className="text-xs font-semibold text-foreground">{t("相关故事")}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{activeQuote.details.story}</p>
                </section>
              ) : null}
              {!activeQuote.details ||
              (!activeQuote.details.authorBio &&
                !activeQuote.details.analysis &&
                !activeQuote.details.background &&
                !activeQuote.details.createdAt &&
                !activeQuote.details.poetAge &&
                !activeQuote.details.story) ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t("这条摘句暂时没有更多解读，先读一读原文，或换一句看看。")}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
                <span className="min-w-0 truncate">
                  {t("出处")}: {credit}
                </span>
                {activeQuote.link ? (
                  <a
                    href={activeQuote.link}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 underline underline-offset-2 hover:text-foreground"
                  >
                    {t("查看来源")}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
