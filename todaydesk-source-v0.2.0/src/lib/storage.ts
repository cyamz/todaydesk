// 单一数据源：所有面板通过本模块读写状态。
//
// 状态分两层保存：
// - 本机镜像：localStorage 里的纯状态 JSON，格式与旧版完全一致。它是同步读写的，
//   所以新标签页首屏立刻有数据，不会先闪一下默认内容。
// - 账号存储：chrome.storage.sync，跟随 Chrome 登录的 Google 账号，换设备后数据跟过来。
//   接口是异步的，所以写入先落镜像、防抖后再上传；读取靠启动时对账和 onChanged 监听。
//   没登录或没开同步时，Chrome 把它当普通本机存储用，功能不受影响。
//
// 冲突策略：按写入时间戳后写覆盖，整份替换。两台设备同时改，只保留较晚的那一份。
// 对组件的契约不变：读取同步返回，写入同步生效，调用方不需要关心账号存储。
import { useSyncExternalStore } from "react";
import { dateKey } from "./dates";
import { builtinTranslationFor, isQuote, isQuoteSourceId } from "./quote-sources";
import { decodeSync, encodeSync, isSyncKey, SYNC_CHUNK_PREFIX, SYNC_META_KEY, SYNC_TOTAL_BYTES } from "./sync-codec";
import { normalizeRefreshSeconds } from "./refresh-interval";
import { isLanguage } from "./i18n";
import { isBuiltinQuoteLang } from "./builtin-curated";
import { isPanelBlur, isPanelTone } from "./panel-style";
import { isTimerStyle } from "./timer-styles";
import { defaultCards, normalizeCards } from "./cards";
import { defaultTemplates, legacyDetails, normalizeTemplates, templateOf } from "./templates";
import {
  DEFAULT_TRANSLATE_FROM,
  DEFAULT_TRANSLATE_TO,
  EXTRA_TRANSLATE_LANGS,
  isKnownTranslateLang,
} from "./translation";
import {
  clampInt,
  DEFAULT_NEED_LABELS,
  defaultPrinciples,
  defaultTags,
  isIdeaNeed,
  isPrincipleKind,
  LIMITS,
  normalizeNeedLabels,
  normalizeTags,
  parseClock,
  resolveKind,
} from "./commander";
import type {
  AppState,
  BaseSettings,
  Branch,
  BranchEntry,
  BranchRecord,
  BranchStatus,
  Idea,
  LibraryProject,
  Principle,
  Profile,
  ProfileData,
  QuickLink,
  Settings,
  TodoItem,
} from "./types";
import { isWallpaperPhoto, isWallpaperSourceId } from "./wallpaper-sources";

const KEY = "todaydesk.state.v1";
/** 镜像对应的写入时间戳（毫秒）。旧版本没有这个键，读到 0 就按旧数据处理 */
const STAMP_KEY = "todaydesk.state.v1.u";

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_LINKS: QuickLink[] = [
  { id: "l-gmail", title: "邮箱", url: "https://mail.google.com" },
  { id: "l-gh", title: "GitHub", url: "https://github.com" },
  { id: "l-yt", title: "YouTube", url: "https://www.youtube.com" },
  { id: "l-zhihu", title: "知乎", url: "https://www.zhihu.com" },
  { id: "l-bili", title: "哔哩哔哩", url: "https://www.bilibili.com" },
  { id: "l-x", title: "X", url: "https://x.com" },
  { id: "l-figma", title: "Figma", url: "https://www.figma.com" },
  { id: "l-cal", title: "日历", url: "https://calendar.google.com" },
];

/** 设置里跨配置共享的那一半（分类、模板、目标、版式）：新建配置时原样带走 */
const SHARED_KEYS = [
  "panelTone",
  "panelBlur",
  "displayName",
  "focusMinutes",
  "breakMinutes",
  "timerStyle",
  "curfew",
  "focusStartMinutes",
  "cooldownHours",
  "staleDays",
  "tags",
  "needLabels",
  "exerciseMinutes",
  "curfewSettleMinutes",
  "templates",
  "cards",
  "cardsDefault",
] as const;

/** 取出一份设置里共享的那部分（深拷贝，之后各配置互不影响） */
export function baseSettingsOf(settings: Settings): BaseSettings {
  const out = {} as Record<string, unknown>;
  for (const key of SHARED_KEYS) out[key] = clone(settings[key]);
  return out as BaseSettings;
}

/** 把共享设置合并回完整设置：本机那部分（语言、主题、壁纸、显示哪些卡片、每日一句）保持原样 */
export function mergeSettings(base: Settings, shared: BaseSettings): Settings {
  return { ...base, ...clone(shared) };
}
export const DEFAULT_SETTINGS: Settings = {
  language: "zh-CN",
  panelTone: "auto",
  panelBlur: 24,
  displayName: "",
  theme: "auto",
  wallpaper: "dawn",
  wallpaperSource: "builtin",
  wallpaperRefreshSec: 0,
  showLinks: true,
  showTranslate: true,
  translateFrom: DEFAULT_TRANSLATE_FROM,
  translateTo: DEFAULT_TRANSLATE_TO,
  translateExtraLangs: [],
  showTodos: true,
  showCalendar: true,
  showWeekReview: true,
  showTimer: true,
  showQuote: true,
  quoteSource: "builtin",
  builtinQuoteLangs: ["zh", "en"],
  quoteRefreshSec: 0,
  focusMinutes: 25,
  breakMinutes: 5,
  timerStyle: "plain",
  showCommander: true,
  curfew: "23:00",
  focusStartMinutes: 30,
  cooldownHours: 48,
  staleDays: 7,
  tags: defaultTags(),
  needLabels: { ...DEFAULT_NEED_LABELS },
  exerciseMinutes: 30,
  curfewSettleMinutes: 60,
  cards: defaultCards(),
  // 用户没改过就是内置默认；在布局编辑里点「设为默认版式」会换成他自己摆的那套
  cardsDefault: defaultCards(),
  templates: defaultTemplates(defaultTags()),
};

export const DEFAULT_STATE: AppState = {
  links: DEFAULT_LINKS,
  todos: [],
  settings: DEFAULT_SETTINGS,
  branches: [],
  ideas: [],
  principles: defaultPrinciples(),
  projects: [],
  habitLog: {},
  focusLog: {},
  dayNotes: {},
  wallpaperPhoto: null,
  quote: null,
  activeProfileId: "profile-default",
  profiles: [
    {
      id: "profile-default",
      name: "默认配置",
      createdAt: 0,
      updatedAt: 0,
      data: null,
      settings: baseSettingsOf(DEFAULT_SETTINGS),
    },
  ],
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** 快捷入口接受的地址：网页地址，以及 chrome:// 浏览器内置页面（如 chrome://extensions）。
 *  导入的备份、旧数据里可能混着 javascript: 这类协议，不能让它们进到快捷入口里 */
const ALLOWED_LINK_URL = /^(https?:\/\/|chrome:\/\/)/i;

export function isAllowedLinkUrl(url: string): boolean {
  return ALLOWED_LINK_URL.test(url);
}

/** 兼容旧版本数据：逐字段兜底，缺什么补什么，不整体覆盖 */
function normalize(raw: unknown): AppState {
  if (!raw || typeof raw !== "object") return clone(DEFAULT_STATE);
  const o = raw as Partial<AppState>;
  const now = Date.now();
  const links = Array.isArray(o.links)
    ? o.links.filter(
        (l): l is QuickLink => !!l && typeof l.url === "string" && ALLOWED_LINK_URL.test(l.url) && typeof l.title === "string",
      )
    : clone(DEFAULT_LINKS);
  // 旧版本待办没有 day 字段：按创建时间回填归属日期，保证历史数据仍可编辑
  const todos = Array.isArray(o.todos)
    ? o.todos
        .filter((t): t is TodoItem => !!t && typeof t.text === "string")
        .map((t) => ({
          ...t,
          day: typeof t.day === "string" && t.day ? t.day : dateKey(new Date(t.createdAt ?? Date.now())),
        }))
    : [];
  // 搜索框删除后 settings 里不再有引擎字段。这里显式剔除，否则展开旧数据时会把它们原样带回来，
  // 下次写入又照抄进存储；字符串数组里的 search 同样不再需要
  const { engines: _engines, activeEngine: _activeEngine, ...keptSettings } = (o.settings ?? {}) as Partial<Settings> &
    Record<string, unknown>;
  const settings: Settings = { ...DEFAULT_SETTINGS, ...keptSettings };
  // 导入备份 / 旧版本可能写着未知的源；不认识的源一律退回内置壁纸。custom 是本机自定义背景，也要保住
  if (settings.wallpaperSource !== "custom" && !isWallpaperSourceId(settings.wallpaperSource)) {
    settings.wallpaperSource = "builtin";
  }
  // 未知的金句来源（旧备份、手改过的文件）退回内置摘句，保证离线也有内容
  if (!isQuoteSourceId(settings.quoteSource)) {
    settings.quoteSource = "builtin";
  }
  if (!isLanguage(settings.language)) settings.language = "zh-CN";
  if (!isPanelTone(settings.panelTone)) settings.panelTone = "auto";
  if (!isPanelBlur(settings.panelBlur)) settings.panelBlur = 24;
  if (!Array.isArray(settings.builtinQuoteLangs)) {
    settings.builtinQuoteLangs = ["zh", "en"];
  } else {
    const unique = Array.from(new Set(settings.builtinQuoteLangs.filter(isBuiltinQuoteLang)));
    settings.builtinQuoteLangs = unique.length > 0 ? unique : ["zh"];
  }
  if (!isTimerStyle(settings.timerStyle)) settings.timerStyle = "plain";
  if (typeof settings.showCommander !== "boolean") settings.showCommander = true;
  // 快捷翻译：只认目录里的额外语言；语言对坏了就退回默认中英
  if (typeof settings.showTranslate !== "boolean") settings.showTranslate = true;
  const extraTranslateCatalog = new Set(EXTRA_TRANSLATE_LANGS.map((lang) => lang.id));
  const rawExtraTranslate = Array.isArray(settings.translateExtraLangs) ? settings.translateExtraLangs : [];
  settings.translateExtraLangs = Array.from(
    new Set(rawExtraTranslate.filter((code): code is string => typeof code === "string" && extraTranslateCatalog.has(code))),
  );
  if (
    typeof settings.translateFrom !== "string" ||
    !isKnownTranslateLang(settings.translateFrom, settings.translateExtraLangs)
  ) {
    settings.translateFrom = DEFAULT_TRANSLATE_FROM;
  }
  if (
    typeof settings.translateTo !== "string" ||
    !isKnownTranslateLang(settings.translateTo, settings.translateExtraLangs)
  ) {
    settings.translateTo = DEFAULT_TRANSLATE_TO;
  }
  if (settings.translateFrom === settings.translateTo) {
    settings.translateFrom = DEFAULT_TRANSLATE_FROM;
    settings.translateTo = DEFAULT_TRANSLATE_TO;
  }
  // 分类标签与捕获箱副标签都是用户内容：坏了就退回默认，但绝不写死显示文字
  settings.tags = normalizeTags(settings.tags);
  settings.needLabels = normalizeNeedLabels(settings.needLabels);
  settings.exerciseMinutes = clampInt(settings.exerciseMinutes, 0, 600, DEFAULT_SETTINGS.exerciseMinutes);
  settings.curfewSettleMinutes = clampInt(
    settings.curfewSettleMinutes,
    5,
    240,
    DEFAULT_SETTINGS.curfewSettleMinutes,
  );
  // 卡片顺序与宽度：旧版本没有这个字段，补默认版式；未知卡片 / 非法宽度由 normalizeCards 逐项兜底
  settings.cards = normalizeCards(settings.cards);
  settings.cardsDefault = normalizeCards(settings.cardsDefault);
  // 主线模板：跟着分类走。旧版本没有这个字段就按分类生成默认模板；
  // 新建分类还没配模板时补一套通用的，改名后模板名也跟着走
  settings.templates = normalizeTemplates(settings.templates, settings.tags);
  // 宵禁允许显式关闭（空串）；其余非法值退回默认时刻，避免把整块状态读残
  if (typeof settings.curfew !== "string") settings.curfew = DEFAULT_SETTINGS.curfew;
  else if (settings.curfew !== "" && parseClock(settings.curfew) === null) settings.curfew = DEFAULT_SETTINGS.curfew;
  settings.focusStartMinutes = clampInt(settings.focusStartMinutes, 5, 120, DEFAULT_SETTINGS.focusStartMinutes);
  settings.cooldownHours = clampInt(settings.cooldownHours, 1, 168, DEFAULT_SETTINGS.cooldownHours);
  settings.staleDays = clampInt(settings.staleDays, 1, 60, DEFAULT_SETTINGS.staleDays);
  settings.wallpaperRefreshSec = normalizeRefreshSeconds(settings.wallpaperRefreshSec);
  settings.quoteRefreshSec = normalizeRefreshSeconds(settings.quoteRefreshSec);
  const wallpaperPhoto = isWallpaperPhoto(o.wallpaperPhoto) ? o.wallpaperPhoto : null;
  let quote = isQuote(o.quote) ? o.quote : null;
  // v0.9.0 新增英文译文：旧版本存下的内置英文摘句没有 translation，按正文补上
  if (quote && quote.source === "builtin" && quote.lang === "en" && !quote.translation) {
    const translation = builtinTranslationFor(quote.text);
    if (translation) quote = { ...quote, translation };
  }
  const focusLog = o.focusLog && typeof o.focusLog === "object" ? (o.focusLog as Record<string, number>) : {};
  const dayNotes = o.dayNotes && typeof o.dayNotes === "object" ? (o.dayNotes as Record<string, string>) : {};
  const branches = normalizeBranches(o.branches, settings.tags, settings.templates);
  const ideas = normalizeIdeas(o.ideas, settings.cooldownHours, settings.tags);
  // 手册是用户内容：旧版本没有这个字段时补上默认手册；用户删空（空数组）时尊重空数组
  const principles = Array.isArray(o.principles) ? normalizePrinciples(o.principles) : defaultPrinciples();
  const habitLog = normalizeHabitLog(o.habitLog);
  const projects = normalizeProjects(o.projects, settings.tags);
  const data: ProfileData = { links, todos, settings, branches, ideas, principles, projects, habitLog, focusLog, dayNotes, wallpaperPhoto, quote };

  // 多套「配置」：每套是一整份数据，再搭一份共享的设置。旧数据没有这个字段，就补一套「默认配置」。
  const profiles: Profile[] = [];
  if (Array.isArray(o.profiles)) {
    for (const item of o.profiles) {
      if (!item || typeof item !== "object") continue;
      const p = item as Partial<Profile>;
      const name = typeof p.name === "string" ? p.name.trim().slice(0, 24) : "";
      if (!name) continue;
      const id = typeof p.id === "string" && p.id ? p.id : createId();
      if (profiles.some((x) => x.id === id)) continue;
      const createdAt = timestampOf(p.createdAt, now);
      const snapshot = p.data && typeof p.data === "object" ? profileDataOf(normalize(p.data)) : null;
      profiles.push({
        id,
        name,
        createdAt,
        updatedAt: timestampOf(p.updatedAt, createdAt),
        data: snapshot,
      });
    }
  }
  let activeProfileId = typeof o.activeProfileId === "string" ? o.activeProfileId : "";
  if (profiles.length === 0) {
    profiles.push({ id: "profile-default", name: "默认配置", createdAt: 0, updatedAt: 0, data: null });
    activeProfileId = "profile-default";
  } else if (!profiles.some((p) => p.id === activeProfileId)) {
    activeProfileId = profiles[0]!.id;
  }
  // 当前生效的配置以顶层字段为准，不存多余快照
  const active = profiles.find((p) => p.id === activeProfileId);
  if (active) {
    active.data = null;
    // 共享设置全系统只留当前这份：分类、模板、目标、版式改一次，所有配置一起变
    active.settings = baseSettingsOf(settings);
  }
  for (const p of profiles) if (p.id !== activeProfileId) delete p.settings;
  return { ...data, activeProfileId, profiles };
}

/** 从一份完整状态里取出「配置数据」部分（去掉配置列表自身） */
function profileDataOf(state: AppState): ProfileData {
  const { activeProfileId: _activeProfileId, profiles: _profiles, ...data } = state;
  return data;
}const BRANCH_STATUSES: BranchStatus[] = ["active", "frozen", "done"];

function textOf(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function timestampOf(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** 推进记录逐条清洗：只留文字非空的，按时间升序排 */
function normalizeRecords(raw: unknown): BranchRecord[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const seen = new Set<string>();
  const out: BranchRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Partial<BranchRecord>;
    const text = typeof r.text === "string" ? r.text.trim().slice(0, LIMITS.record) : "";
    if (!text) continue;
    let id = typeof r.id === "string" && r.id ? r.id : createId();
    while (seen.has(id)) id = createId();
    seen.add(id);
    out.push({ id, text, createdAt: timestampOf(r.createdAt, now) });
  }
  return out.sort((a, b) => a.createdAt - b.createdAt);
}

/** 项目库逐条清洗：标题为空的丢弃，分类退回可用标签，记录复用推进记录的清洗规则 */
function normalizeProjects(raw: unknown, tags: Settings["tags"]): LibraryProject[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const list: LibraryProject[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const p = item as Partial<LibraryProject>;
    const title = textOf(p.title, LIMITS.title).trim();
    if (!title) continue;
    let id = typeof p.id === "string" && p.id ? p.id : createId();
    while (seen.has(id)) id = createId();
    seen.add(id);
    const createdAt = timestampOf(p.createdAt, now);
    list.push({
      id,
      title,
      kind: resolveKind(tags, p.kind),
      createdAt,
      updatedAt: timestampOf(p.updatedAt, createdAt),
      records: normalizeRecords(p.records),
    });
  }
  // 最近动过的排前面，和「多久没动」的提示对得上
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** 某块内容里的条目逐条清洗：文字非空的留着，按写的先后排 */
function normalizeDetailsEntry(raw: unknown, at: number): BranchEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: BranchEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const e = item as Partial<BranchEntry>;
    const text = typeof e.text === "string" ? e.text.trim().slice(0, LIMITS.record * 4) : "";
    if (!text) continue;
    let id = typeof e.id === "string" && e.id ? e.id : createId();
    while (seen.has(id)) id = createId();
    seen.add(id);
    out.push({ id, text, done: e.done === true, createdAt: timestampOf(e.createdAt, at) });
  }
  return out.sort((a, b) => a.createdAt - b.createdAt);
}

/** 整份 details：只认当前模板里存在的块，其余（换过分类留下的旧块）丢掉，避免无限长 */
function normalizeDetails(raw: unknown, fieldIds: string[], at: number): Record<string, BranchEntry[]> {
  const out: Record<string, BranchEntry[]> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const fieldId of fieldIds) {
    const entries = normalizeDetailsEntry((raw as Record<string, unknown>)[fieldId], at);
    if (entries.length > 0) out[fieldId] = entries;
  }
  return out;
}

/** 分支逐条清洗：字段缺失补空，active 多于一条时只保留最近更新的那条，其余转为冻结 */
function normalizeBranches(raw: unknown, tags: Settings["tags"], templates: Settings["templates"]): Branch[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const list: Branch[] = [];
  const seen = new Set<string>();
  let activeKept = false;
  const cleaned = raw
    .filter((item): item is Partial<Branch> => !!item && typeof item === "object")
    .map((item) => {
      const id = typeof item.id === "string" && item.id && !seen.has(item.id) ? item.id : createId();
      seen.add(id);
      const createdAt = timestampOf(item.createdAt, now);
      const status: BranchStatus = BRANCH_STATUSES.includes(item.status as BranchStatus)
        ? (item.status as BranchStatus)
        : "frozen";
      const kind = resolveKind(tags, item.kind);
      const template = templateOf(templates, kind);
      const blocker = textOf(item.blocker, LIMITS.blocker);
      const nextAction = textOf(item.nextAction, LIMITS.nextAction);
      const prompt = textOf(item.prompt, LIMITS.prompt);
      // 旧版本只存了卡点 / 下一步 / 一大段提示词：第一次读到时按语义搬进模板各块，
      // 原字段也原样留着（导出备份、续接 Prompt 还要用），界面上只看 details
      const details =
        item.details && typeof item.details === "object"
          ? normalizeDetails(item.details, template.fields.map((f) => f.id), timestampOf(item.createdAt, now))
          : legacyDetails({ blocker, nextAction, prompt }, template);
      return {
        id,
        title: textOf(item.title, LIMITS.title).trim() || "未命名主线",
        kind,
        status,
        blocker,
        nextAction,
        prompt,
        details,
        createdAt,
        updatedAt: timestampOf(item.updatedAt, createdAt),
        frozenAt: status === "frozen" ? timestampOf(item.frozenAt, now) : null,
        doneAt: status === "done" ? timestampOf(item.doneAt, now) : null,
        records: normalizeRecords(item.records),
      } satisfies Branch;
    })
    // 活跃的那条排最前，保证「只留一条 active」时保留的是最新推进过的
    .sort((a, b) => (a.status === "active" ? 0 : 1) - (b.status === "active" ? 0 : 1) || b.updatedAt - a.updatedAt);
  for (const branch of cleaned) {
    if (branch.status === "active") {
      if (activeKept) {
        list.push({ ...branch, status: "frozen", frozenAt: now, doneAt: null });
        continue;
      }
      activeKept = true;
    }
    list.push(branch);
  }
  return list;
}

function normalizeIdeas(raw: unknown, cooldownHours: number, tags: Settings["tags"]): Idea[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const seen = new Set<string>();
  const list: Idea[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Partial<Idea>;
    const text = textOf(o.text, LIMITS.idea).trim();
    if (!text) continue;
    const id = typeof o.id === "string" && o.id && !seen.has(o.id) ? o.id : createId();
    seen.add(id);
    const createdAt = timestampOf(o.createdAt, now);
    list.push({
      id,
      text,
      kind: resolveKind(tags, o.kind),
      need: isIdeaNeed(o.need) ? o.need : "itch",
      createdAt,
      cooldownUntil: timestampOf(o.cooldownUntil, createdAt + cooldownHours * 3_600_000),
    });
  }
  return list;
}

function normalizePrinciples(raw: unknown[]): Principle[] {
  const seen = new Set<string>();
  const list: Principle[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Partial<Principle>;
    const text = textOf(o.text, LIMITS.principle).trim();
    if (!text || !isPrincipleKind(o.kind)) continue;
    const id = typeof o.id === "string" && o.id && !seen.has(o.id) ? o.id : createId();
    seen.add(id);
    list.push({ id, kind: o.kind, text, createdAt: timestampOf(o.createdAt, 0) });
  }
  return list;
}

function normalizeHabitLog(raw: unknown): Record<string, true> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, true> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(key)) out[key] = true;
  }
  return out;
}

type Mirror = { state: AppState; stamp: number };

function readMirror(): Mirror | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return { state: normalize(JSON.parse(raw)), stamp: Number(localStorage.getItem(STAMP_KEY)) || 0 };
  } catch {
    return null;
  }
}

function writeMirror(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
    localStorage.setItem(STAMP_KEY, String(stamp));
    localStorage.setItem(ACTIVE_KEY, cache.activeProfileId);
  } catch {
    // 配额异常时保持内存态可用，不让页面崩溃
  }
}

/** 扩展页面里才有 chrome.storage.sync；主站预览（localhost）没有，只用本机镜像 */
const remote = typeof chrome !== "undefined" ? (chrome.storage?.sync ?? null) : null;

const initialMirror = readMirror();
/** 本机记住的那套配置。上次用着「单位」，电脑重启后打开新标签页还是「单位」 */
const ACTIVE_KEY = "todaydesk.activeProfile";

function readActiveKey(): string {
  try {
    return localStorage.getItem(ACTIVE_KEY) ?? "";
  } catch {
    return "";
  }
}

/** 按本机记住的配置铺好顶层数据（共享设置随顶层走，所有配置共用一份） */
function applyProfile(state: AppState): AppState {
  const remembered = readActiveKey();
  // 本机记住的那套优先：两台电脑各用一套时，对方上传的 activeProfileId 不该把本机拽过去
  const mine = remembered ? state.profiles.find((p) => p.id === remembered) : undefined;
  const target = mine && mine.id !== state.activeProfileId ? mine : null;
  const active = target ?? state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];
  if (!active) return state;
  const shared = active.settings;
  // 当前生效这套的内容就放在顶层（normalize 时把它的 active.data 清空了），启动时必须用顶层那份；
  // 否则每次刷新都会退回默认数据。只有「换成本机记住的另一套」时才没有顶层数据可用
  const data: ProfileData = active.data
    ? clone(active.data)
    : active.id === state.activeProfileId
      ? profileDataOf(clone(state))
      : blankProfileData(state.settings.language);
  if (!target) {
    return {
      ...data,
      settings: shared ? mergeSettings(data.settings, shared) : data.settings,
      activeProfileId: active.id,
      profiles: state.profiles,
    };
  }
  // 换了一套：上一层配置的数据还留在它自己的槽位里，不能跟着被覆盖
  const profiles = state.profiles.map((p) => {
    if (p.id === target.id) return { ...p, data: null };
    if (p.id === state.activeProfileId && !p.data) {
      return { ...p, data: clone(profileDataOf(state)), updatedAt: Date.now() };
    }
    return p;
  });
  return {
    ...data,
    settings: shared ? mergeSettings(data.settings, shared) : data.settings,
    activeProfileId: active.id,
    profiles,
  };
}
let cache: AppState = applyProfile(initialMirror ? initialMirror.state : clone(DEFAULT_STATE));
/** cache 对应的写入时间戳（毫秒）；0 表示来自旧版本数据，写入时间未知 */
let stamp = initialMirror ? initialMirror.stamp : 0;
const listeners = new Set<(snapshot: AppState) => void>();

function emit(): void {
  for (const listener of listeners) listener(cache);
}

// ---------- 账号同步 ----------

const UPLOAD_DELAY_MS = 1500;
let timer: ReturnType<typeof setTimeout> | undefined;
/** 有改动还没上传 */
let pending = false;
let uploading = false;
let retryDelayMs = 1000;
/** 每次本机状态变化加一。用来发现「上传还在路上时状态又变了」 */
let revision = 0;
/** 账号存储里现有的分片键，状态变小后用来清理多出来的旧分片 */
let chunkKeys = new Set<string>();

export type SyncIssue = "quota" | "retry" | null;
let issue: SyncIssue = null;
const issueListeners = new Set<(issue: SyncIssue) => void>();

function setIssue(next: SyncIssue): void {
  if (next === issue) return;
  issue = next;
  for (const listener of issueListeners) listener(issue);
}

function scheduleUpload(delay = UPLOAD_DELAY_MS): void {
  pending = true;
  if (timer !== undefined || uploading) return;
  timer = setTimeout(() => {
    timer = undefined;
    void upload();
  }, delay);
}

/** 放弃还没上传的改动：本机即将被更新的数据覆盖，旧内容不该再传上去 */
function cancelUpload(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  pending = false;
}

function uploadNow(): void {
  if (!pending || uploading) return;
  cancelUpload();
  pending = true;
  void upload();
}

async function upload(): Promise<void> {
  if (!remote || !pending || uploading) return;
  pending = false;
  uploading = true;
  const version = revision;
  try {
    const { meta, items, bytes } = encodeSync({ u: stamp, state: cache });
    // 超限要等用户精简数据，下一次写入会重新调度
    if (bytes > SYNC_TOTAL_BYTES) {
      setIssue("quota");
      return;
    }
    await remote.set({ ...items, [SYNC_META_KEY]: meta });
    // 状态变小后分片数会减少。旧分片不会再被读取，但会一直占着配额，顺手清掉
    const stale = [...chunkKeys].filter((key) => !(key in items));
    if (stale.length) await remote.remove(stale);
    chunkKeys = new Set(Object.keys(items));
    setIssue(null);
    retryDelayMs = 1000;
  } catch (error) {
    // 只有容量类错误才需要等用户处理；其余（限流、断网）都是暂时的，会自行恢复
    const overQuota = /QUOTA_BYTES|MAX_ITEMS/.test(String(error));
    setIssue(overQuota ? "quota" : "retry");
    if (!overQuota) {
      // 临时失败按指数退避重试
      scheduleUpload(retryDelayMs);
      retryDelayMs = Math.min(retryDelayMs * 2, 300_000);
    }
  } finally {
    uploading = false;
    if (revision !== version) {
      // 上传期间状态又变了（本机继续编辑，或采用了更新的账号数据）：刚传出去的已经过期，
      // 不补传的话它会盖住更新的那份。立即用当前状态再传一次
      cancelUpload();
      scheduleUpload(0);
    } else if (pending && timer === undefined) {
      // 上传期间又有改动，当时排不上队，这里补一次调度
      scheduleUpload();
    }
  }
}

/** 用一份更新的状态覆盖本机。来源是账号存储或同设备的其他标签页，总之比当前这份新 */
function adopt(next: AppState, nextStamp: number): void {
  cancelUpload();
  revision += 1;
  stamp = nextStamp;
  // 另一台电脑可能正用着别的配置：采用它的数据后仍按本机记住的那套铺开，
  // 不跟着对方的 activeProfileId 跳过去（两台电脑各用一套时要的就是这个）
  cache = applyProfile(next);
  writeMirror();
  setIssue(null);
  retryDelayMs = 1000;
  emit();
}

/** 启动对账：决定本机和账号谁覆盖谁 */
async function hydrate(): Promise<void> {
  if (!remote) return;
  try {
    const items = await remote.get(null);
    chunkKeys = new Set(Object.keys(items).filter((key) => key.startsWith(SYNC_CHUNK_PREFIX)));
    const data = decodeSync(items);
    // 账号里的数据更新，以账号为准
    if (data && data.u > stamp) {
      adopt(normalize(data.state), data.u);
      return;
    }
    // 元数据在、分片却凑不齐：账号数据还在陆续到达。这时不能当成账号是空的去上传，
    // 否则会把本机数据盖到一份更新的账号数据上。等 onChanged 通知再读
    if (!data && SYNC_META_KEY in items) return;
    // 走到这里：要么账号还是空的（把本机数据传上去，完成绑定），要么本机有还没传上去的改动
    if (!initialMirror) return;
    if (!stamp) {
      // 旧版本的数据没有写入时间。按现在计，否则别的设备会认为它比谁都旧
      stamp = Date.now();
      writeMirror();
    }
    if (encodeSync({ u: stamp, state: cache }).bytes > SYNC_TOTAL_BYTES) setIssue("quota");
    else scheduleUpload();
  } catch {
    // 账号存储读不到就先用本机数据，下一次写入时会再试
  }
}
void hydrate();

/** 账号存储变化后读取。自己上传后的回声时间戳相同，不会被采用 */
async function pull(): Promise<void> {
  // 本机数据超限时这台设备暂时独立：它的数据传不上去，也不该被账号里的数据覆盖
  if (!remote || issue === "quota") return;
  try {
    const data = decodeSync(await remote.get(null));
    if (data && data.u > stamp) adopt(normalize(data.state), data.u);
  } catch {
    // 读不到就等下一次变更事件
  }
}

if (remote) {
  // sync 区域自己的事件，其他存储区域的变化不会进来
  remote.onChanged.addListener((changes) => {
    if (Object.keys(changes).some(isSyncKey)) void pull();
  });
}

// 同设备其他标签页写入镜像时同步：镜像里永远是最新值，直接采用
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    const next = readMirror();
    if (next) {
      adopt(next.state, next.stamp);
      return;
    }
    // 镜像被整个清掉（比如清除浏览数据）：先回到默认值，再试着从账号存储找回。
    // 时间戳记为 0，这样只要账号里还有数据就会被采用，而不会反过来用空状态盖掉它
    cancelUpload();
    revision += 1;
    stamp = 0;
    cache = clone(DEFAULT_STATE);
    emit();
    void pull();
  });
  // 关标签页前把还没上传的改动发出去。发不出去也没关系，下次打开时对账会补上
  window.addEventListener("pagehide", uploadNow);
}

export function getSnapshot(): AppState {
  return cache;
}

export function subscribe(listener: (snapshot: AppState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 所有写入的统一出口：同步更新内存态与镜像，再择机上传到账号存储 */
function commit(next: AppState): void {
  revision += 1;
  // 配置表里只留当前生效这套的共享设置（分类、模板、目标、版式、卡片），
  // 别的配置留着旧副本的话，下次切过去会把它又铺回顶层
  const shared = baseSettingsOf(next.settings);
  const profiles = next.profiles.map((p) => {
    const { settings: _settings, ...rest } = p;
    return p.id === next.activeProfileId ? { ...rest, settings: shared } : rest;
  });
  cache = { ...next, profiles };
  stamp = Date.now();
  writeMirror();
  emit();
  if (remote) scheduleUpload();
}

export function setState(patch: Partial<AppState> | ((prev: AppState) => Partial<AppState>)): void {
  const delta = typeof patch === "function" ? patch(cache) : patch;
  commit({ ...cache, ...delta });
}

export function patchSettings(delta: Partial<Settings>): void {
  setState((prev) => ({ settings: { ...prev.settings, ...delta } }));
}

/** 新建空白配置时的数据：不带走任何链接 / 待办 / 主线，只留界面语言 */
export function blankProfileData(language: Settings["language"]): ProfileData {
  const base = profileDataOf(clone(DEFAULT_STATE));
  return {
    ...base,
    links: [],
    todos: [],
    branches: [],
    ideas: [],
    principles: [],
    habitLog: {},
    focusLog: {},
    dayNotes: {},
    wallpaperPhoto: null,
    quote: null,
    settings: { ...base.settings, language },
  };
}

/**
 * 把当前生效这套配置的顶层数据存回它自己的槽位，准备切到别的配置。
 * 槽位里不存共享设置（分类、模板、目标、版式全局只有一份）：留着旧副本的话，
 * 下次切回来会把过时的目标又铺回顶层。
 */
function stashActive(state: AppState): Profile[] {
  const data = clone(profileDataOf(state));
  return state.profiles.map((p) => (p.id === state.activeProfileId ? { ...p, data, updatedAt: Date.now() } : p));
}

/** 切换配置：先存好当前这套，再把目标那套的数据铺到顶层 */
export function switchProfile(id: string): boolean {
  if (id === cache.activeProfileId) return true;
  const target = cache.profiles.find((p) => p.id === id);
  if (!target) return false;
  // 共享设置不跟着数据走：铺开之后仍然是顶层那一份（分类、模板、目标、版式全局只有一套）
  const data: ProfileData = target.data ? clone(target.data) : blankProfileData(cache.settings.language);
  data.settings = mergeSettings(data.settings, baseSettingsOf(cache.settings));
  const profiles = stashActive(cache).map((p) => (p.id === id ? { ...p, data: null } : p));
  commit({ ...data, activeProfileId: id, profiles });
  return true;
}

/**
 * 新建一套配置并立刻切过去；名字为空返回 null。
 * blank=true 只建一套空配置；blank=false 把当前这套的分类、共享设置和全部内容复制一份
 * （换来一处地方接着用），随后可以直接清空内容。
 */
export function createProfile(name: string, blank = true): string | null {
  const label = name.trim().slice(0, 24);
  if (!label) return null;
  const id = createId();
  const now = Date.now();
  const profiles = stashActive(cache);
  profiles.push({ id, name: label, createdAt: now, updatedAt: now, data: null });
  // 分类、模板、目标、版式这些习惯所有配置共用，新建时自然就带着（见 commit）
  if (!blank) {
    commit({ ...clone(profileDataOf(cache)), activeProfileId: id, profiles });
    return id;
  }
  // 空配置只清内容：分类、模板、目标、版式、卡片顺序这些习惯仍然沿用当前这份
  const data = blankProfileData(cache.settings.language);
  data.settings = mergeSettings(data.settings, baseSettingsOf(cache.settings));
  commit({ ...data, activeProfileId: id, profiles });
  return id;
}

export function renameProfile(id: string, name: string): boolean {
  const label = name.trim().slice(0, 24);
  const target = cache.profiles.find((p) => p.id === id);
  if (!target || !label) return false;
  commit({
    ...cache,
    profiles: cache.profiles.map((p) => (p.id === id ? { ...p, name: label, updatedAt: Date.now() } : p)),
  });
  return true;
}

/** 删除一套配置（至少留一套）；删的是当前生效的，就切到剩下的第一套 */
export function deleteProfile(id: string): boolean {
  if (cache.profiles.length <= 1) return false;
  const target = cache.profiles.find((p) => p.id === id);
  if (!target) return false;
  if (id !== cache.activeProfileId) {
    commit({ ...cache, profiles: cache.profiles.filter((p) => p.id !== id) });
    return true;
  }
  const rest = cache.profiles.filter((p) => p.id !== id);
  const next = rest.find((p) => p.data !== null) ?? rest[0]!;
  const data: ProfileData = next.data ? clone(next.data) : blankProfileData(cache.settings.language);
  data.settings = mergeSettings(data.settings, baseSettingsOf(cache.settings));
  commit({
    ...data,
    activeProfileId: next.id,
    profiles: rest.map((p) => (p.id === next.id ? { ...p, data: null } : p)),
  });
  return true;
}

export function resetState(): void {
  commit(clone(DEFAULT_STATE));
}

export function exportState(): string {
  return JSON.stringify(cache, null, 2);
}

/** 至少要带着朝夕状态的某一块（链接、待办或设置），否则不是本扩展的备份 */
function looksLikeBackup(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const o = value as Record<string, unknown>;
  return (
    Array.isArray(o.links) ||
    Array.isArray(o.todos) ||
    Array.isArray(o.branches) ||
    Array.isArray(o.ideas) ||
    Array.isArray(o.principles) ||
    (!!o.settings && typeof o.settings === "object")
  );
}

export function importState(text: string): { ok: boolean; error?: string } {
  try {
    const parsed = JSON.parse(text) as unknown;
    // 以前任何 JSON 对象都能"导入成功"，结果是把全部数据换成默认值
    if (!looksLikeBackup(parsed)) return { ok: false, error: "内容不是朝夕的备份文件" };
    commit(normalize(parsed));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "解析失败" };
  }
}

/** 是否处于扩展环境（账号存储可用）。主站预览里为 false，此时只有本机镜像 */
export const SYNC_ACTIVE = remote !== null;

/** 账号同步的问题：quota 表示数据超过上限、只保存在本机；retry 表示正在自动重试 */
export function getSyncIssue(): SyncIssue {
  return issue;
}

function subscribeIssue(listener: (issue: SyncIssue) => void): () => void {
  issueListeners.add(listener);
  return () => issueListeners.delete(listener);
}

export function useSyncIssue(): SyncIssue {
  return useSyncExternalStore(subscribeIssue, getSyncIssue, getSyncIssue);
}

/** 组件侧统一入口：返回最新状态，任何写入都会触发重渲染 */
export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
