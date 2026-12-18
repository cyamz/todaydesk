/**
 * 页眉的每日一句：安静地放在时钟右侧，不抢主区的注意力。
 * 内容来自 lib/quote-sources；切换来源、换一句都在设置面板完成。
 */
import { useLayoutEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { getQuoteSource, quoteCredit } from "@/lib/quote-sources";
import { loadQuote, setBuiltinQuote, useQuoteLoadState } from "@/lib/quote-subscription";
import { useAppState } from "@/lib/storage";

export function QuoteOfDay({ className = "" }: { className?: string }) {
  const { quote, settings } = useAppState();
  const load = useQuoteLoadState();
  const source = getQuoteSource(settings.quoteSource);
  const activeQuote = quote && quote.source === settings.quoteSource ? quote : null;
  const busy = load.loading && load.source === settings.quoteSource;
  const refreshable = source?.refreshable ?? false;
  const [dense, setDense] = useState(false);
  const quoteTextRef = useRef<HTMLParagraphElement>(null);

  // 英文长句会在窄一档的列宽里折成三行；此时把字号收小一档，
  // 避免整块内容变高、把上方的标题行往上顶。按真实行数判断，不按字数猜。
  useLayoutEffect(() => {
    const el = quoteTextRef.current;
    if (!el || !activeQuote || activeQuote.lang !== "en") {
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
  }, [activeQuote?.text, activeQuote?.lang]);

  const refresh = () => {
    if (busy) return;
    void loadQuote(settings.quoteSource, { fresh: true, excludeText: activeQuote?.text });
  };

  const credit = activeQuote ? quoteCredit(activeQuote) : "";
  const hoverTranslation =
    activeQuote?.source === "builtin" && activeQuote.lang === "en" && activeQuote.translation
      ? activeQuote.translation
      : null;

  return (
    <section
      aria-label="每日一句"
      aria-live="polite"
      // 句子区恢复原来的贴底：和时钟共享一行，短句往下靠；整个区固定和时钟同高，换句不带动下方
      className={`flex min-w-0 flex-col gap-2.5 lg:min-h-[9.33rem] ${className}`}
    >
      <header className="flex items-center gap-2 text-[10px] tracking-[0.2em] text-muted-foreground lg:justify-end">
        <span>每日一句</span>
        <span className="size-0.5 rounded-full bg-current opacity-50" />
        <span className="tracking-normal">{source?.name ?? "内置摘句"}</span>
        {refreshable ? (
          <button
            type="button"
            onClick={refresh}
            disabled={busy}
            aria-label="换一句"
            title="换一句"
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
              className={`min-w-0 ${hoverTranslation ? "td-quote-hover" : ""}`}
              tabIndex={hoverTranslation ? 0 : undefined}
              aria-describedby={hoverTranslation ? "quote-translation-tip" : undefined}
            >
              <p
                ref={quoteTextRef}
                className={`td-quote ${activeQuote.lang === "en" ? "td-quote-en" : ""} ${dense ? "td-quote--dense" : ""}`}
                title={hoverTranslation ? undefined : activeQuote.text}
                data-dense={dense ? "true" : undefined}
              >
                “{activeQuote.text}”
              </p>
              {hoverTranslation ? (
                <span id="quote-translation-tip" role="tooltip" className="td-quote-translation">
                  <span className="td-quote-translation-label">
                    中文译文
                    {activeQuote.author ? (
                      <span className="td-quote-translation-author">作者：{activeQuote.author}</span>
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
                <span className="shrink-0 text-muted-foreground/55">· 悬停看译文</span>
              ) : null}
            </figcaption>
          </figure>
        ) : load.error ? (
          <div className="flex flex-col gap-2">
            <p className="max-w-[30rem] text-xs leading-relaxed text-muted-foreground">{load.error}</p>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={refresh}
                className="text-foreground underline decoration-current/30 underline-offset-4 hover:decoration-current"
              >
                重试
              </button>
              <button
                type="button"
                onClick={setBuiltinQuote}
                className="text-muted-foreground underline decoration-current/30 underline-offset-4 hover:text-foreground"
              >
                改用内置摘句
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
    </section>
  );
}
