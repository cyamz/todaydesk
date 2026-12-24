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

/** 分支的领域类型：自媒体选题 / Skill 制作 / 工具制作 / 长期学习 */
export type BranchKind = "topic" | "skill" | "tool" | "learn";

export type BranchStatus = "active" | "frozen" | "done";

/** 一条主线分支。同一时间最多只有一条 active，由 storage 的 normalize 兜底 */
export type Branch = {
  id: string;
  title: string;
  kind: BranchKind;
  status: BranchStatus;
  /** 当前卡点，一句话 */
  blocker: string;
  /** 下次打开的唯一具体动作 */
  nextAction: string;
  /** 喂给 AI 的续接 Prompt，可为空 */
  prompt: string;
  createdAt: number;
  /** 最近一次有进展的时间，用于僵尸分支提示 */
  updatedAt: number;
  frozenAt: number | null;
  doneAt: number | null;
};

/** 捕获箱条目的性质：卡死主线的刚需可跳过冷却，手痒（想烧 Token）置灰折叠 */
export type IdeaNeed = "blocker" | "itch";

/** 捕获箱里的一条灵感，冷却期内不允许升为主线 */
export type Idea = {
  id: string;
  text: string;
  kind: BranchKind;
  need: IdeaNeed;
  createdAt: number;
  /** 早于该时间戳不允许升为主线；刚需条目忽略此字段 */
  cooldownUntil: number;
};

export type PrincipleKind = "creed" | "redline" | "review";

/** 指挥官手册里的一条原则 */
export type Principle = {
  id: string;
  kind: PrincipleKind;
  text: string;
  createdAt: number;
};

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
  /** 指挥官工作台：聚光灯、状态带、捕获箱与手册抽屉 */
  showCommander: boolean;
  /** 宵禁时间 HH:MM；空串表示关闭宵禁 */
  curfew: string;
  /** 聚光灯「开始 N 分钟」与状态带提示使用的时长（分钟） */
  focusStartMinutes: number;
  /** 捕获箱冷却小时数；刚需条目不受限 */
  cooldownHours: number;
  /** 活跃主线多少天没动静就提示 */
  staleDays: number;
};

export type AppState = {
  links: QuickLink[];
  todos: TodoItem[];
  settings: Settings;
  /** 分支列表：active 至多一条，frozen / done 归档保留 */
  branches: Branch[];
  /** 捕获箱：灵感、想造的工具、想修的 Bug 都进这里 */
  ideas: Idea[];
  /** 手册：心法 / 红线 / 复盘 */
  principles: Principle[];
  /** 日期键 YYYY-MM-DD → 当天是否已运动 */
  habitLog: Record<string, true>;
  /** 日期键 YYYY-MM-DD → 当天完成的专注段数 */
  focusLog: Record<string, number>;
  /** 日期键 YYYY-MM-DD → 当天一句话备注（可在日历里编辑任意日期） */
  dayNotes: Record<string, string>;
  /** 当前订阅的在线壁纸照片；内置或自定义背景时为 null */
  wallpaperPhoto: WallpaperPhoto | null;
  /** 当前显示的每日一句；关闭或还没取到时为 null */
  quote: Quote | null;
};
