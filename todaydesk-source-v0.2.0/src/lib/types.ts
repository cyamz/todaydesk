/** 跨组件共享的数据契约：所有面板都通过 lib/storage 读写这一份状态。 */
import type { Language } from "./i18n";
import type { BuiltinQuoteLang } from "./builtin-curated";
import type { PanelBlur, PanelTone } from "./panel-style";
import type { Quote, QuoteSourceId } from "./quote-sources";
import type { TimerStyleId } from "./timer-styles";
import type { WallpaperPhoto, WallpaperSourceId } from "./wallpaper-sources";

export type QuickLink = {
  id: string;
  /** 显示名称，用于卡片文字与「直达」匹配 */
  title: string;
  /** 完整地址，必须带协议头 */
  url: string;
};

export type TodoItem = {
  id: string;
  text: string;
  done: boolean;
  /** 归属日期 YYYY-MM-DD：可在日历里编辑任意历史/未来日期 */
  day: string;
  /** 创建时间戳，用于稳定排序 */
  createdAt: number;
  /** 完成时间戳，未完成为 null */
  doneAt: number | null;
};

export type ThemePref = "auto" | "light" | "dark";

export type Settings = {
  /** 界面语言，默认简体中文 */
  language: Language;
  /** 面板框体底色：黑色 / 白色 / 跟随页面主题 */
  panelTone: PanelTone;
  /** 面板毛玻璃模糊强度（px），0 表示关闭 */
  panelBlur: PanelBlur;
  displayName: string;
  theme: ThemePref;
  /** 壁纸预设 id，见 lib/wallpapers */
  wallpaper: string;
  /** "builtin" = 内置渐变壁纸；"custom" = 本机上传的图片或视频；其他 = 订阅中的在线壁纸源（见 lib/wallpaper-sources） */
  wallpaperSource: "builtin" | "custom" | WallpaperSourceId;
  /** 在线壁纸自动刷新秒数；0 = 每天一次（保持旧行为） */
  wallpaperRefreshSec: number;
  showLinks: boolean;
  showTodos: boolean;
  showCalendar: boolean;
  showWeekReview: boolean;
  showTimer: boolean;
  /** 页眉的每日一句：内置、词霸每日一句、今日诗词或一言诗词 */
  showQuote: boolean;
  /** "builtin" = 离线内置摘句；其他 = 订阅中的在线来源（见 lib/quote-sources） */
  quoteSource: QuoteSourceId;
  /** 内置摘句启用的语言包（可多选） */
  builtinQuoteLangs: BuiltinQuoteLang[];
  /** 摘句自动刷新秒数；0 = 每天一次（保持旧行为） */
  quoteRefreshSec: number;
  focusMinutes: number;
  breakMinutes: number;
  /** 专注计时数字的艺术样式，见 lib/timer-styles */
  timerStyle: TimerStyleId;
};

export type AppState = {
  links: QuickLink[];
  todos: TodoItem[];
  settings: Settings;
  /** 日期键 YYYY-MM-DD → 当天完成的专注段数 */
  focusLog: Record<string, number>;
  /** 日期键 YYYY-MM-DD → 当天一句话备注（可在日历里编辑任意日期） */
  dayNotes: Record<string, string>;
  /** 当前订阅的在线壁纸照片；内置或自定义背景时为 null */
  wallpaperPhoto: WallpaperPhoto | null;
  /** 当前显示的每日一句；关闭或还没取到时为 null */
  quote: Quote | null;
};
