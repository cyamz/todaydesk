// 新标签页装配层：只负责壁纸、主题、栅格布局与设置面板开关。
// 各面板的内部状态与交互都在各自文件内闭环，不在此透传业务数据。
import { type ReactNode, useCallback, useEffect, useState, useSyncExternalStore } from "react";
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
import { TranslatePanel } from "./TranslatePanel";
import { CommanderDrawer } from "./CommanderDrawer";
import { useT } from "@/hooks/use-i18n";
import type { CardId } from "@/lib/types";
import { CardBoard } from "./CardBoard";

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

/** 页脚字标：Z·晨线（墨底圆角方形、纸白 Z、上横杠升起的橙色朝阳）+ 朝夕。与 brand/final/zhaoxi-icon.svg 同源。 */
function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden="true">
      <rect width="128" height="128" rx="29" fill="#141413" />
      <rect x="32" y="40" width="64" height="15" fill="#faf9f5" />
      <rect x="32" y="73" width="64" height="15" fill="#faf9f5" />
      <polygon points="84,55 96,55 44,73 32,73" fill="#faf9f5" />
      <path d="M54 40 a13 13 0 0 1 26 0 z" fill="#d97757" />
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
  const [layoutEdit, setLayoutEdit] = useState(false);
  // 移动端：只开过「普通标签页」时，新标签页不会被扩展接管，得手动把默认页指过来
  const [mobileHint, setMobileHint] = useState(false);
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

  // 手机 Chrome 的扩展不接管新标签页：用别的方式打开本页时给一句用法提示，本机记住，别每次都弹
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.id) return;
    if (!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) return;
    if (window.location.pathname.endsWith("/newtab.html")) return;
    try {
      if (localStorage.getItem("todaydesk.mobileHintDismissed") === "1") return;
    } catch {
      return;
    }
    setMobileHint(true);
  }, []);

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

  // 布局编辑只改顺序和宽度；可见性还是各自的开关说了算
  function showCard(id: CardId): boolean {
    switch (id) {
      case "status":
      case "spotlight":
      case "capture":
        return settings.showCommander;
      case "links":
        return settings.showLinks;
      case "translate":
        return settings.showTranslate;
      case "todo":
        return settings.showTodos;
      case "timer":
        return settings.showTimer;
      case "calendar":
        return settings.showCalendar;
      case "review":
        return settings.showWeekReview;
    }
  }

  function renderCard(id: CardId): ReactNode {
    switch (id) {
      case "status":
        return <StatusBand />;
      case "spotlight":
        return <SpotlightCard />;
      case "links":
        return <QuickLinks />;
      case "translate":
        return <TranslatePanel />;
      case "todo":
        return <TodoPanel />;
      case "timer":
        return <FocusTimer />;
      case "calendar":
        return <CalendarPanel />;
      case "review":
        return <WeekReview />;
      case "capture":
        return <CapturePanel />;
    }
  }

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
        {mobileHint ? (
          <div className="td-panel flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-xs leading-relaxed text-foreground">
            <span className="min-w-0 flex-1">
              {t("手机上的 Chrome 不会把朝夕当新标签页用：在地址栏输入 chrome://newtab → 菜单 → 添加至主屏幕，之后从桌面打开就是这页。")}
            </span>
            <button
              type="button"
              onClick={() => {
                setMobileHint(false);
                try {
                  localStorage.setItem("todaydesk.mobileHintDismissed", "1");
                } catch {
                  // 存不下就只是下次再提示一次
                }
              }}
              aria-label={t("知道了")}
              className="td-btn td-inset shrink-0 px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {t("知道了")}
            </button>
          </div>
        ) : null}
        <header className="td-page-header relative flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-end lg:gap-6">
          <div className="min-w-0 lg:col-span-7">
            <ClockGreeting />
          </div>
          {settings.showQuote ? (
            // 右上角按钮是绝对定位的一排：手册按钮出现时这排更宽，摘句区要让出对应宽度，
            // 否则右对齐的「换一句」会被手册按钮压住点不到
            <div className={"min-w-0 lg:col-span-5 lg:pb-1 " + (settings.showCommander ? "lg:pr-[5.5rem]" : "lg:pr-14")}>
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

        <main className="flex flex-1 flex-col">
          <CardBoard
            cards={settings.cards}
            shown={showCard}
            editMode={layoutEdit}
            onExitEdit={() => setLayoutEdit(false)}
            renderCard={renderCard}
          />
        </main>

        <footer className="td-page-footer flex flex-wrap items-end justify-between gap-6 border-t border-border/50 pt-5">
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <span className="flex items-center gap-2 text-xs font-medium tracking-[0.18em] text-muted-foreground">
              <BrandMark className="size-4" />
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

      <SettingsPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        onEditLayout={() => {
          setPanelOpen(false);
          setLayoutEdit(true);
        }}
      />
      <CommanderDrawer open={drawerOpen} onClose={closeDrawer} />
    </div>
  );
}
