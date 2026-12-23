// 新标签页装配层：只负责壁纸、主题、栅格布局与设置面板开关。
// 各面板的内部状态与交互都在各自文件内闭环，不在此透传业务数据。
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { BookOpen, Settings as SettingsIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useAppState } from "@/lib/storage";
import { getWallpaper } from "@/lib/wallpapers";
import { nowDate, subscribeClock } from "@/lib/clock";
import { weekProgress, yearProgress } from "@/lib/dates";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";
import { useTodayKey } from "@/hooks/use-today";
import { isWallpaperPhotoFresh } from "@/lib/wallpaper-sources";
import { loadWallpaperPhoto } from "@/lib/wallpaper-subscription";
import { getQuoteSource, isQuoteFresh } from "@/lib/quote-sources";
import { loadQuote } from "@/lib/quote-subscription";
import { ensureCustomWallpaperLoaded, useCustomWallpaper } from "@/lib/custom-wallpaper";
import { ClockGreeting } from "./ClockGreeting";
import { QuoteOfDay } from "./QuoteOfDay";
import { QuickLinks } from "./QuickLinks";
import { TodoPanel } from "./TodoPanel";
import { CalendarPanel } from "./CalendarPanel";
import { WeekReview } from "./WeekReview";
import { FocusTimer } from "./FocusTimer";
import { SettingsPanel } from "./SettingsPanel";
import { StatusBand } from "./StatusBand";
import { SpotlightCard } from "./SpotlightCard";
import { CapturePanel } from "./CapturePanel";
import { CommanderDrawer } from "./CommanderDrawer";
import { useT } from "@/hooks/use-i18n";

function ProgressStat({ label, value, caption }: { label: string; value: number; caption: string }) {
  return (
    <div className="flex min-w-[168px] flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[11px] tracking-wide text-muted-foreground">
        <span>{label}</span>
        <span className="font-medium tabular-nums text-foreground/70">{value}%</span>
      </div>
      <div className="td-progress-track h-1 w-full overflow-hidden rounded-full bg-muted/70">
        <div
          className="td-progress-fill h-full rounded-full bg-foreground/35 transition-[width] duration-700 ease-out"
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      <span className="text-[11px] text-muted-foreground/80">{caption}</span>
    </div>
  );
}

/** 页脚进度：跟随全局时钟刷新。本周进度含当天已过时间的比例，跨过午夜也会更新 */
function ProgressStats() {
  const now = useSyncExternalStore(subscribeClock, nowDate, nowDate);
  const year = yearProgress(now);
  const week = weekProgress(now);
  const t = useT();
  return (
    <div className="flex flex-wrap gap-8">
      <ProgressStat
        label={t("年度进度")}
        value={Math.round((year.done / year.total) * 100)}
        caption={t("第 {done} / {total} 天", { done: year.done, total: year.total })}
      />
      <ProgressStat label={t("本周进度")} value={week} caption={t("周一为一周起点")} />
    </div>
  );
}

/** 页脚字标：旦（太阳出地平线）+ 朝夕。横线用 currentColor，随所处文字与主题取色。 */
function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden="true">
      <path d="M36 74 A28 28 0 0 1 92 74 Z" fill="#d97757" />
      <rect x="24" y="74" width="80" height="12" rx="6" fill="currentColor" />
    </svg>
  );
}

export function NewTab() {
  const { settings, wallpaperPhoto, quote } = useAppState();
  const t = useT();
  const customWallpaper = useCustomWallpaper();
  const { resolvedTheme, setTheme } = useTheme();
  const [panelOpen, setPanelOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const todayKey = useTodayKey();
  const onlineSource =
    settings.wallpaperSource === "builtin" || settings.wallpaperSource === "custom" ? null : settings.wallpaperSource;
  const quoteSource = getQuoteSource(settings.quoteSource);
  // 今日诗词每天固定一首，即便之前为别的来源设过定时刷新，也不在这里空转
  const quoteRefreshSec = quoteSource?.refreshable === false ? 0 : settings.quoteRefreshSec;

  // 主题偏好由设置面板写入，next-themes 负责落到 <html class="dark">
  useEffect(() => {
    setTheme(settings.theme === "auto" ? "system" : settings.theme);
  }, [settings.theme, setTheme]);

  // 在线壁纸订阅：当天还没有照片（刚订阅 / 跨天 / 上次失败）就补一张；
  // 设置了定时刷新时，按 fetchedAt 起算的间隔判断是否到期
  useEffect(() => {
    if (!onlineSource) return;
    if (isWallpaperPhotoFresh(wallpaperPhoto, onlineSource, todayKey, settings.wallpaperRefreshSec)) return;
    void loadWallpaperPhoto(onlineSource, { fresh: settings.wallpaperRefreshSec > 0 });
  }, [onlineSource, wallpaperPhoto, todayKey, settings.wallpaperRefreshSec]);

  // 每日一句：关闭显示时不发请求；跨天、换源、到期或上次没取到就补一句
  useEffect(() => {
    if (!settings.showQuote) return;
    if (
      isQuoteFresh(quote, settings.quoteSource, todayKey, quoteRefreshSec, settings.builtinQuoteLangs)
    ) {
      return;
    }
    void loadQuote(settings.quoteSource, { fresh: quoteRefreshSec > 0 });
  }, [
    quote,
    settings.quoteSource,
    settings.showQuote,
    settings.builtinQuoteLangs,
    todayKey,
    quoteRefreshSec,
  ]);

  // 定时刷新：每次换成功后 effect 重跑，下一轮从新照片的 fetchedAt 重新计时
  useEffect(() => {
    if (!onlineSource || !wallpaperPhoto || wallpaperPhoto.source !== onlineSource) return;
    if (settings.wallpaperRefreshSec <= 0) return;
    const timer = window.setInterval(() => {
      void loadWallpaperPhoto(onlineSource, { fresh: true });
    }, settings.wallpaperRefreshSec * 1000);
    return () => window.clearInterval(timer);
  }, [onlineSource, wallpaperPhoto, settings.wallpaperRefreshSec]);

  useEffect(() => {
    if (!settings.showQuote || quoteRefreshSec <= 0 || !quote || quote.source !== settings.quoteSource) return;
    const timer = window.setInterval(() => {
      void loadQuote(settings.quoteSource, { fresh: true, excludeText: quote.text });
    }, quoteRefreshSec * 1000);
    return () => window.clearInterval(timer);
  }, [quote, settings.quoteSource, settings.showQuote, quoteRefreshSec]);

  // 自定义背景存在 IndexedDB 里，启动时读一次；只读本机，不发任何网络请求
  useEffect(() => {
    void ensureCustomWallpaperLoaded();
  }, []);

  // 显式主题以设置为准：next-themes 的 resolvedTheme 首帧可能还没就绪，否则深色模式会先闪一下浅色壁纸
  const systemDark =
    resolvedTheme === "dark" ||
    (resolvedTheme === undefined && typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches));
  const mode = settings.theme === "dark" || (settings.theme === "auto" && systemDark) ? "dark" : "light";
  const panelTone = settings.panelTone === "auto" ? mode : settings.panelTone;
  const wallpaper = getWallpaper(settings.wallpaper);
  const remotePhoto =
    onlineSource && isWallpaperPhotoFresh(wallpaperPhoto, onlineSource, todayKey, settings.wallpaperRefreshSec)
      ? wallpaperPhoto
      : null;
  const customKind = settings.wallpaperSource === "custom" ? customWallpaper.meta?.kind : undefined;
  const customImage = customKind === "image" ? customWallpaper.url : null;
  const customVideo = customKind === "video" ? customWallpaper.url : null;
  const customName = settings.wallpaperSource === "custom" ? (customWallpaper.meta?.name ?? null) : null;
  // 视频背景（自定义视频）：系统要求减少动态效果时只留静态渐变
  const prefersReducedMotion = usePrefersReducedMotion();
  const wallpaperVideo = prefersReducedMotion ? undefined : (customVideo ?? undefined);
  const photoUrl = remotePhoto?.url ?? customImage;

  return (
    <div
      data-panel-tone={panelTone}
      data-panel-blur={settings.panelBlur}
      className={
        "relative min-h-[100dvh] text-foreground" +
        (wallpaperVideo ? " td-video-wallpaper" : "") +
        (photoUrl ? " td-photo-wallpaper" : "")
      }
      style={
        photoUrl
          ? {
              backgroundImage: 'url("' + photoUrl + '")',
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
            }
          : { background: wallpaper[mode] }
      }
    >
      {wallpaperVideo ? (
        // 自定义视频循环播放；铺满容器、不拦鼠标，下面的内容照常叠在上面
        <video
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          src={wallpaperVideo}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
        />
      ) : null}
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[1180px] flex-col gap-7 px-5 py-8 sm:px-7 lg:px-10 lg:py-10">
        <header className="td-page-header relative flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-end lg:gap-6">
          <div className="min-w-0 lg:col-span-7">
            <ClockGreeting />
          </div>
          {settings.showQuote ? (
            <div className="min-w-0 lg:col-span-5 lg:pb-1 lg:pr-14">
              <QuoteOfDay className="lg:items-end lg:text-right" />
            </div>
          ) : null}
          <div className="absolute right-0 top-1 flex items-center gap-1">
            {settings.showCommander ? (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label={t("打开指挥官手册")}
                title={t("指挥官手册")}
                className="td-btn td-inset size-9 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <BookOpen className="size-4" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              aria-label={t("打开设置")}
              title={t("设置")}
              className="td-btn td-inset size-9 shrink-0 text-muted-foreground hover:text-foreground"
            >
              <SettingsIcon className="size-4" />
            </button>
          </div>
        </header>

        {settings.showCommander ? <StatusBand /> : null}

        <main className="grid flex-1 items-start gap-6 lg:grid-cols-12">
          <section className="flex flex-col gap-6 lg:col-span-7">
            {settings.showCommander ? <SpotlightCard /> : null}
            {settings.showLinks ? <QuickLinks /> : null}
            {settings.showCalendar ? <CalendarPanel /> : null}
          </section>
          <section className="flex flex-col gap-6 lg:col-span-5">
            {settings.showTodos ? <TodoPanel /> : null}
            {settings.showTimer ? <FocusTimer /> : null}
            {settings.showWeekReview ? <WeekReview /> : null}
            {settings.showCommander ? <CapturePanel /> : null}
          </section>
        </main>

        <footer className="td-page-footer flex flex-wrap items-end justify-between gap-6 border-t border-border/50 pt-5">
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <span className="flex items-center gap-2 text-xs font-medium tracking-[0.18em] text-muted-foreground">
              <BrandMark className="size-3.5" />
              {t("朝夕")}
            </span>
            {remotePhoto ? (
              <a
                href={remotePhoto.link}
                target="_blank"
                rel="noreferrer"
                title={remotePhoto.title + " — " + remotePhoto.credit}
                className="max-w-[min(70vw,520px)] truncate text-[11px] text-muted-foreground/85 underline-offset-2 hover:text-foreground hover:underline"
              >
                {remotePhoto.title} · {remotePhoto.credit}
              </a>
            ) : null}
            {customName ? (
              <span
                className="max-w-[min(70vw,520px)] truncate text-[11px] text-muted-foreground/85"
                title={customName}
              >
                {t("本地背景 · {name}", { name: customName })}
              </span>
            ) : null}
          </div>
          <ProgressStats />
        </footer>
      </div>

      <SettingsPanel open={panelOpen} onClose={() => setPanelOpen(false)} />
      <CommanderDrawer open={drawerOpen} onClose={closeDrawer} />
    </div>
  );
}
