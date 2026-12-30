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

/** 分支的分类标签 id：默认给了四类，用户可在设置里改名、增删，所以这里只约束成字符串 */
export type BranchKind = string;

/** 一条可自定义的分类标签；id 存进 Branch / Idea 的 kind，label 是显示文字 */
export type KindTag = { id: string; label: string };

export type BranchStatus = "active" | "frozen" | "done";

/** 一条推进记录：主线是长期的事，每次推进都留一条，不会随一次「完成」消失 */
export type BranchRecord = {
  id: string;
  text: string;
  createdAt: number;
};

/**
 * 模板里的一块内容。分类不同，主线的样子就不同：
 * 选题有论点、论据、举例、参考；学习有框架、概念、练习、盲区。
 */
export type FieldKind = "note" | "checklist";

export type TemplateField = {
  id: string;
  /** 显示名，用户内容：不翻译，也不能为空 */
  label: string;
  /** note = 写一段话；checklist = 一条一行、勾掉就算推进 */
  kind: FieldKind;
  /** 空着的时候输入框里的提示 */
  placeholder: string;
};

/** 一个分类对应的一整套字段（存在 settings.templates，随账号同步） */
export type BranchTemplate = {
  id: BranchKind;
  label: string;
  fields: TemplateField[];
};

/** 主线上某一类内容里的一条：勾选类的每条可勾掉，备注类的永远算「已经写了」 */
export type BranchEntry = {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
};

/** 一条主线分支。同一时间最多只有一条 active，由 storage 的 normalize 兜底 */
export type Branch = {
  id: string;
  title: string;
  kind: BranchKind;
  status: BranchStatus;
  /** 当前卡点，一句话 */
  blocker: string;
  /** 下次打开的具体方向 */
  nextAction: string;
  /** 喂给 AI 的上下文，可为空 */
  prompt: string;
  /** 按模板记下的内容：字段 id → 若干条；换分类后新字段是空的，旧内容留着不会丢 */
  details: Record<string, BranchEntry[]>;
  createdAt: number;
  /** 最近一次有进展的时间，用于僵尸分支提示 */
  updatedAt: number;
  frozenAt: number | null;
  doneAt: number | null;
  /** 推进记录：按时间先后排，可增可删 */
  records: BranchRecord[];
};

/** 项目库里的一次推进：和主线的推进记录同形，一条一句，按时间先后排 */
export type ProjectRecord = {
  id: string;
  text: string;
  createdAt: number;
};

/**
 * 项目库里的一条长期选题 / 活动：可以反复立项，也可以随时放回库里。
 * 立项后它的 id 就是聚光灯里那条主线的 id，所以推进记录天然连续——
 * 收起再开、隔几个月再开，都是同一份记录。
 */
export type LibraryProject = {
  id: string;
  title: string;
  kind: BranchKind;
  /** 最近一次推进（立项、记一条、放回库）的时间，用于「多久没动」和排序 */
  updatedAt: number;
  createdAt: number;
  /** 在库里记下的推进 / 笔记，不依赖它当下是不是主线 */
  records: ProjectRecord[];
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

/** 主区卡片 id，顺序与宽度规则见 lib/cards */
export type CardId = "status" | "spotlight" | "links" | "translate" | "calendar" | "todo" | "timer" | "review" | "capture";

/** 12 栏栅格里的占位：窄 5 栏、宽 7 栏、整行 12 栏 */
export type CardSpan = 5 | 7 | 12;

export type CardLayout = { id: CardId; span: CardSpan };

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
  /** 快捷翻译：两个输入框随输入自动互译 */
  showTranslate: boolean;
  /** 快捷翻译左侧（源）与右侧（目标）语言代码，见 lib/translation */
  translateFrom: string;
  translateTo: string;
  /** 用户额外添加的翻译语言代码（来自 lib/translation 的 EXTRA_TRANSLATE_LANGS） */
  translateExtraLangs: string[];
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
  /** 主线与捕获箱共用的分类标签；id 存进 Branch / Idea 的 kind，可改名增删 */
  tags: KindTag[];
  /** 捕获箱两条副标签的显示文字（刚需 / 手痒），只影响文案，不影响冷却规则 */
  needLabels: { blocker: string; itch: string };
  /** 每日运动时长（分钟）：状态带的运动按钮按这个目标显示 */
  exerciseMinutes: number;
  /** 宵禁到点后先显示「已封盘」多少分钟，之后只留一句明早见，不再倒计时下一轮 */
  curfewSettleMinutes: number;
  /** 主区卡片的顺序与宽度（含指挥官卡片），见 lib/cards */
  cards: CardLayout[];
  /** 用户自己定下的默认版式：「恢复默认布局」和新建配置都按它来；没设过就等于内置默认 */
  cardsDefault: CardLayout[];
  /** 每个分类的主线模板（字段清单）：新建分类时自动补一套通用的，见 lib/templates */
  templates: BranchTemplate[];
};

/** 一套「配置」里的整份数据（不含配置列表本身） */
export type ProfileData = {
  links: QuickLink[];
  todos: TodoItem[];
  settings: Settings;
  /** 分支列表：active 至多一条，frozen / done 归档保留 */
  branches: Branch[];
  /** 捕获箱：灵感、想造的工具、想修的 Bug 都进这里 */
  ideas: Idea[];
  /** 手册：心法 / 红线 / 复盘 */
  principles: Principle[];
  /** 项目库：长期选题与活动的候选列表，可反复开为主线 */
  projects: LibraryProject[];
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

/** 一套有名字的配置（比如「单位」「家」）：每套都有自己的一整份数据 */
/**
 * 整套设置拆成两半：
 * - 共享的那部分（分类、内容块模板、目标、版式、卡片）存在 Profile.settings 里，
 *   新建配置时原样带过去，各处看到的是同一套习惯。
 * - 「这台电脑」的那部分（界面语言、主题、壁纸、显示哪些卡片、每日一句来源）留在每套数据自己身上，
 *   换个地方用可以不一样。
 */
export type BaseSettings = Omit<Settings, "language" | "theme" | "wallpaper" | "wallpaperSource" | "wallpaperRefreshSec" | "showLinks" | "showTranslate" | "translateFrom" | "translateTo" | "translateExtraLangs" | "showTodos" | "showCalendar" | "showWeekReview" | "showTimer" | "showQuote" | "showCommander" | "quoteSource" | "builtinQuoteLangs" | "quoteRefreshSec">;

export type Profile = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** 该配置的数据快照；当前生效的那套存 null，以顶层字段为准 */
  data: ProfileData | null;
  /** 这套配置共享的设置（分类、模板、目标、版式、卡片）；老数据放在 data.settings 里，读取时补齐 */
  settings?: BaseSettings | null;
  /** 留给以后：新建配置时「只建配置」的形态提示 */
  kind?: "blank" | "data";
};

export type AppState = ProfileData & {
  activeProfileId: string;
  /** 至少有一套「默认配置」 */
  profiles: Profile[];
};
