/**
 * 每日一句的来源目录与抓取逻辑。
 *
 * 内置摘句完全离线；其余三个是公开 API，只有用户点选后才联网：
 * - 词霸每日一句：英文短句 + 中文译句，接口支持按日期取最近某一天；
 * - 今日诗词：随机一首古诗词里的一句，带作者、朝代与出处；
 * - 一言诗词：从 Hitokoto 的诗词分类里随机取一句。
 *
 * 三者都不需要 API Key。词霸的接口不允许跨域，订阅时需申请 open.iciba.com
 * 的站点访问许可；另外两个接口允许跨域，直接 fetch 即可。
 */
import { dateKey, relativeDayLabel } from "./dates";
import type { Language } from "./i18n";
import { BUILTIN_POETRY } from "./builtin-poetry";
import { BUILTIN_ENGLISH } from "./builtin-english";
import {
  BUILTIN_CURATED,
  BUILTIN_QUOTE_LANGS,
  type BuiltinQuoteLang,
  type QuoteDetails,
} from "./builtin-curated";

export { BUILTIN_QUOTE_LANGS };
export type { BuiltinQuoteLang, QuoteDetails };

export type QuoteSourceId =
  | "builtin"
  | "iciba"
  | "jinrishici"
  | "hitokoto"
  | "sagius"
  | "aphorisms"
  | "motivational";

export type QuoteSourceKind = "offline" | "daily" | "random";

export type QuoteSource = {
  id: QuoteSourceId;
  name: string;
  blurb: string;
  /** 该来源产出的语言；multi 表示内置摘句可选多种语言 */
  lang: QuoteLang | "multi";
  kind: QuoteSourceKind;
  /** 能否「换一句」：今日诗词每天固定一首，接口没有换首的参数 */
  refreshable: boolean;
  license: string;
  homepage?: string;
  /** 浏览器内直接 fetch 会被 CORS 拦住的源，需要先申请这些 origin 的宿主权限 */
  origins?: string[];
  /** 设置面板里的订阅卡片底色 */
  swatch: string;
};

export type QuoteLang = BuiltinQuoteLang;

export type Quote = {
  source: QuoteSourceId;
  lang: QuoteLang;
  /** 主句：英文原句或中文诗行 */
  text: string;
  /** 中文译文；中文源为空 */
  translation?: string;
  author?: string;
  title?: string;
  dynasty?: string;
  /** 词霸接口返回的句子日期，换一句时可能是前几天的句子 */
  edition?: string;
  /** 抓取当天（本地日期）。跨天后自动换一句 */
  day: string;
  fetchedAt: number;
  link?: string;
  /** 内置金句的扩展解读（部分条目提供） */
  details?: QuoteDetails;
};

export const QUOTE_SOURCES: QuoteSource[] = [
  {
    id: "builtin",
    name: "内置摘句",
    blurb: "完全离线的多语言金句与古诗词，按所选语言每天轮换一句",
    lang: "multi",
    kind: "offline",
    refreshable: true,
    license: "内置 · 无需联网",
    swatch: "linear-gradient(135deg, #6f604d, #383128)",
  },
  {
    id: "iciba",
    name: "词霸每日一句",
    blurb: "英文短句与中文译句，来自金山词霸的每日一句",
    lang: "en",
    kind: "daily",
    refreshable: true,
    license: "金山词霸 · 公开接口",
    origins: ["https://open.iciba.com/*"],
    homepage: "https://www.iciba.com/",
    swatch: "linear-gradient(135deg, #34668f, #1c3248)",
  },
  {
    id: "jinrishici",
    name: "今日诗词",
    blurb: "从二十余万首古诗词里随机摘一句",
    lang: "zh",
    kind: "daily",
    refreshable: false,
    license: "今日诗词 · 公开接口",
    homepage: "https://www.jinrishici.com/",
    swatch: "linear-gradient(135deg, #625284, #2c2540)",
  },
  {
    id: "hitokoto",
    name: "一言诗词",
    blurb: "每次刷新，随机遇见一句古诗词",
    lang: "zh",
    kind: "random",
    refreshable: true,
    license: "一言 Hitokoto · 公开接口",
    homepage: "https://hitokoto.cn/",
    swatch: "linear-gradient(135deg, #9a5a44, #542c21)",
  },
  {
    id: "sagius",
    name: "Sagius 哲学金句",
    blurb: "英语、法语、德语、西班牙语的哲学名言，按当前界面语言取句",
    lang: "multi",
    kind: "random",
    refreshable: true,
    license: "Sagius · 公开接口",
    homepage: "https://sagius.app/",
    swatch: "linear-gradient(135deg, #4b6470, #20313a)",
  },
  {
    id: "aphorisms",
    name: "格言双语",
    blurb: "韩语与英语双语格言，每条都标注出处与考据，来自 aphorisms 公开接口",
    lang: "ko",
    kind: "random",
    refreshable: true,
    license: "aphorisms · 公开接口",
    homepage: "https://github.com/jjh2613/aphorisms",
    swatch: "linear-gradient(135deg, #7b5a8f, #382845)",
  },
  {
    id: "motivational",
    name: "日语句集",
    blurb: "从公开的 MotivationalAPI 日语句集中随机抽取一句励志短句",
    lang: "ja",
    kind: "random",
    refreshable: true,
    license: "MotivationalAPI · 公开数据",
    homepage: "https://github.com/gomezmig03/MotivationalAPI",
    swatch: "linear-gradient(135deg, #a05a6a, #522b36)",
  },
];

export function isQuoteSourceId(value: unknown): value is QuoteSourceId {
  return typeof value === "string" && QUOTE_SOURCES.some((source) => source.id === value);
}

export function getQuoteSource(id: string | undefined): QuoteSource | undefined {
  return QUOTE_SOURCES.find((source) => source.id === id);
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

type SeedQuote = Omit<Quote, "source" | "day" | "fetchedAt">;

/**
 * 内置摘句分三部分：各语言人工精选短句（builtin-curated.ts）；从 chinese-poetry
 * 简体版（MIT）五家诗集与苏轼词中精选、逐条核验的古诗词名句（builtin-poetry.ts）；
 * 从 c2p-cmd/Good-Quotes-Authors（MIT）按作者白名单与文本规则质量筛选后的英文名言
 * （builtin-english.ts）。
 * 手写的英文条目与内置英文名言均带中文译文（后者为机器翻译，仅供参考）。
 */
const BASE_QUOTES: SeedQuote[] = [
  {
    lang: "zh",
    text: "山重水复疑无路，柳暗花明又一村。",
    author: "陆游",
    title: "游山西村",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "长风破浪会有时，直挂云帆济沧海。",
    author: "李白",
    title: "行路难·其一",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "会当凌绝顶，一览众山小。",
    author: "杜甫",
    title: "望岳",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "天生我材必有用，千金散尽还复来。",
    author: "李白",
    title: "将进酒",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "千磨万击还坚劲，任尔东西南北风。",
    author: "郑燮",
    title: "竹石",
    dynasty: "清",
  },
  {
    lang: "zh",
    text: "宝剑锋从磨砺出，梅花香自苦寒来。",
    author: "佚名",
    title: "警世贤文",
  },
  {
    lang: "zh",
    text: "不经一番寒彻骨，怎得梅花扑鼻香。",
    author: "黄檗禅师",
    title: "上堂开示颂",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "路漫漫其修远兮，吾将上下而求索。",
    author: "屈原",
    title: "离骚",
    dynasty: "战国",
  },
  {
    lang: "zh",
    text: "海内存知己，天涯若比邻。",
    author: "王勃",
    title: "送杜少府之任蜀州",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "但愿人长久，千里共婵娟。",
    author: "苏轼",
    title: "水调歌头·明月几时有",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "采菊东篱下，悠然见南山。",
    author: "陶渊明",
    title: "饮酒·其五",
    dynasty: "东晋",
  },
  {
    lang: "zh",
    text: "行到水穷处，坐看云起时。",
    author: "王维",
    title: "终南别业",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。",
    author: "苏轼",
    title: "定风波·莫听穿林打叶声",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "此心安处是吾乡。",
    author: "苏轼",
    title: "定风波·南海归赠王定国侍人寓娘",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "苔花如米小，也学牡丹开。",
    author: "袁枚",
    title: "苔",
    dynasty: "清",
  },
  {
    lang: "zh",
    text: "欲穷千里目，更上一层楼。",
    author: "王之涣",
    title: "登鹳雀楼",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "落霞与孤鹜齐飞，秋水共长天一色。",
    author: "王勃",
    title: "滕王阁序",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "疏影横斜水清浅，暗香浮动月黄昏。",
    author: "林逋",
    title: "山园小梅·其一",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "停车坐爱枫林晚，霜叶红于二月花。",
    author: "杜牧",
    title: "山行",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "人间四月芳菲尽，山寺桃花始盛开。",
    author: "白居易",
    title: "大林寺桃花",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "大鹏一日同风起，扶摇直上九万里。",
    author: "李白",
    title: "上李邕",
    dynasty: "唐",
  },
  {
    lang: "zh",
    text: "问渠那得清如许？为有源头活水来。",
    author: "朱熹",
    title: "观书有感·其一",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "纸上得来终觉浅，绝知此事要躬行。",
    author: "陆游",
    title: "冬夜读书示子聿",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "粗缯大布裹生涯，腹有诗书气自华。",
    author: "苏轼",
    title: "和董传留别",
    dynasty: "宋",
  },
  {
    lang: "zh",
    text: "春风得意马蹄疾，一日看尽长安花。",
    author: "孟郊",
    title: "登科后",
    dynasty: "唐",
  },
  ...BUILTIN_POETRY.map(([text, author, title, dynasty]) => ({
    lang: "zh" as const,
    text,
    author,
    title,
    dynasty,
  })),
  ...BUILTIN_ENGLISH.map(([text, author, translation]) => ({
    lang: "en" as const,
    text,
    author,
    translation,
  })),
];

// 人工精选条目优先（可覆盖同名句子的详情），再拼接基础库并去重
const BUILTIN_QUOTES: SeedQuote[] = (() => {
  const seen = new Set<string>();
  const merged: SeedQuote[] = [];
  for (const quote of [...BUILTIN_CURATED, ...BASE_QUOTES]) {
    const key = `${quote.lang}:${quote.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(quote);
  }
  return merged;
})();
const BUILTIN_QUOTE_KEYS = new Set(BUILTIN_QUOTES.map((quote) => `${quote.lang}:${quote.text}`));

/** FNV-1a：把日期键稳定地映射到一条摘句，同一台设备、同一天始终是同一句 */
function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function builtinPool(langs?: BuiltinQuoteLang[]): SeedQuote[] {
  if (!langs || langs.length === 0) return BUILTIN_QUOTES;
  const allowed = new Set(langs);
  const filtered = BUILTIN_QUOTES.filter((quote) => allowed.has(quote.lang));
  return filtered.length > 0 ? filtered : BUILTIN_QUOTES.filter((quote) => quote.lang === "zh");
}

/** 取当天的内置摘句；offset 用于「换一句」时错开一位，langs 限定启用的语言 */
export function pickBuiltinQuote(
  day: string,
  offset = 0,
  excludeText?: string,
  langs?: BuiltinQuoteLang[],
): Quote {
  const pool = builtinPool(langs);
  const start = hashString(day) + offset;
  for (let step = 0; step < pool.length; step += 1) {
    const seed = pool[((start + step) % pool.length + pool.length) % pool.length];
    if (excludeText && seed.text === excludeText) continue;
    return { ...seed, source: "builtin", day, fetchedAt: Date.now() };
  }
  return {
    ...pool[((start % pool.length) + pool.length) % pool.length],
    source: "builtin",
    day,
    fetchedAt: Date.now(),
  };
}

export function builtinQuoteCount(langs?: BuiltinQuoteLang[]): number {
  return builtinPool(langs).length;
}

/** 当前内置摘句的语言是否在启用列表中 */
export function isBuiltinLangEnabled(lang: QuoteLang, langs?: BuiltinQuoteLang[]): boolean {
  if (!langs || langs.length === 0) return lang === "zh";
  return (langs as string[]).includes(lang);
}

/** 旧版本留下的内置英文摘句没有译文：按正文从当前内置数据里补回 */
export function builtinTranslationFor(text: string): string | undefined {
  return BUILTIN_QUOTES.find((quote) => quote.lang === "en" && quote.text === text)?.translation;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

type IcibaPayload = {
  content?: unknown;
  note?: unknown;
  dateline?: unknown;
};

async function fetchIciba(fresh: boolean): Promise<Quote> {
  const url = new URL("https://open.iciba.com/dsapi/");
  // 「换一句」时在最近两个月里挑一天，翻到不同日期的每日一句
  if (fresh) {
    const date = new Date();
    date.setDate(date.getDate() - 1 - Math.floor(Math.random() * 60));
    url.searchParams.set("date", dateKey(date));
  }
  url.searchParams.set("_", String(Date.now()));
  const data = await getJson<IcibaPayload>(url.toString());
  const text = asText(data.content);
  if (!text) throw new Error("EMPTY");
  const edition = asText(data.dateline);
  return {
    source: "iciba",
    lang: "en",
    text,
    translation: asText(data.note) || undefined,
    edition: DATE_KEY.test(edition) ? edition : undefined,
    day: dateKey(),
    fetchedAt: Date.now(),
  };
}

type JinrishiciPayload = {
  data?: {
    content?: unknown;
    origin?: {
      title?: unknown;
      dynasty?: unknown;
      author?: unknown;
      translate?: unknown;
    };
  };
};

async function fetchJinrishici(): Promise<Quote> {
  const data = await getJson<JinrishiciPayload>(`https://v2.jinrishici.com/one.json?_=${Date.now()}`);
  const text = asText(data.data?.content);
  if (!text) throw new Error("EMPTY");
  const origin = data.data?.origin ?? {};
  return {
    source: "jinrishici",
    lang: "zh",
    text,
    translation: asText(origin.translate) || undefined,
    author: asText(origin.author) || undefined,
    title: asText(origin.title) || undefined,
    dynasty: asText(origin.dynasty) || undefined,
    day: dateKey(),
    fetchedAt: Date.now(),
    link: "https://www.jinrishici.com/",
  };
}

type HitokotoPayload = {
  hitokoto?: unknown;
  from?: unknown;
  from_who?: unknown;
  uuid?: unknown;
};

async function fetchHitokoto(excludeText?: string): Promise<Quote> {
  let candidate: Quote | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const data = await getJson<HitokotoPayload>(
      `https://v1.hitokoto.cn/?c=i&encode=json&min_length=6&max_length=48&_=${Date.now()}-${attempt}`,
    );
    const text = asText(data.hitokoto);
    if (!text) continue;
    const uuid = asText(data.uuid);
    candidate = {
      source: "hitokoto",
      lang: "zh",
      text,
      author: asText(data.from_who) || undefined,
      title: asText(data.from) || undefined,
      day: dateKey(),
      fetchedAt: Date.now(),
      link: uuid ? `https://hitokoto.cn/?uuid=${encodeURIComponent(uuid)}` : "https://hitokoto.cn/",
    };
    if (!excludeText || text !== excludeText) return candidate;
  }
  if (candidate) return candidate;
  throw new Error("EMPTY");
}

export type FetchQuoteOptions = {
  /** 用户主动换一句：词霸翻到最近某一天，内置摘句错开一位 */
  fresh?: boolean;
  /** 换一句时尽量避开当前这一句 */
  excludeText?: string;
  /** 内置摘句启用的语言包 */
  builtinLangs?: BuiltinQuoteLang[];
  /** 当前界面语言：多语言在线来源（如 Sagius）按它选择取句语言 */
  uiLanguage?: Language;
};

export async function fetchQuote(source: QuoteSourceId, options: FetchQuoteOptions = {}): Promise<Quote> {
  if (source === "builtin") {
    const count = builtinQuoteCount(options.builtinLangs);
    const offset = options.fresh ? Math.floor(Math.random() * count) : 0;
    return pickBuiltinQuote(dateKey(), offset, options.excludeText, options.builtinLangs);
  }
  if (source === "iciba") return fetchIciba(options.fresh === true);
  if (source === "jinrishici") return fetchJinrishici();
  if (source === "sagius") return fetchSagius(options.uiLanguage, options.excludeText);
  if (source === "aphorisms") return fetchAphorisms(options.excludeText);
  if (source === "motivational") return fetchMotivational(options.excludeText);
  return fetchHitokoto(options.excludeText);
}

type SagiusPayload = {
  quote?: {
    text?: unknown;
    author?: unknown;
    lang?: unknown;
  };
};

const SAGIUS_LANGS = ["en", "fr", "de", "es"] as const;

async function fetchSagius(uiLanguage?: Language, excludeText?: string): Promise<Quote> {
  const requested =
    uiLanguage && (SAGIUS_LANGS as readonly string[]).includes(uiLanguage) ? uiLanguage : "en";
  let candidate: Quote | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const data = await getJson<SagiusPayload>(
      `https://sagius.app/api/v1/quotes/random?lang=${requested}&_=${Date.now()}-${attempt}`,
    );
    const text = asText(data.quote?.text);
    if (!text) continue;
    const lang = SAGIUS_LANGS.includes(data.quote?.lang as (typeof SAGIUS_LANGS)[number])
      ? (data.quote?.lang as QuoteLang)
      : (requested as QuoteLang);
    candidate = {
      source: "sagius",
      lang,
      text,
      author: asText(data.quote?.author) || undefined,
      title: "Sagius",
      day: dateKey(),
      fetchedAt: Date.now(),
      link: "https://sagius.app/",
    };
    if (!excludeText || text !== excludeText) return candidate;
  }
  if (candidate) return candidate;
  throw new Error("EMPTY");
}

type AphorismsPayload = {
  text?: unknown;
  lang?: unknown;
  author?: { name?: unknown };
  source?: { title?: unknown; locator?: unknown; url?: unknown };
};

async function fetchAphorisms(excludeText?: string): Promise<Quote> {
  let candidate: Quote | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const data = await getJson<AphorismsPayload>(
      `https://aphorisms.zotero-like-api.workers.dev/v1/random?lang=ko&_=${Date.now()}-${attempt}`,
    );
    const text = asText(data.text);
    if (!text) continue;
    const locator = asText(data.source?.locator);
    const title = [asText(data.source?.title), locator].filter(Boolean).join(" · ");
    const url = asText(data.source?.url);
    candidate = {
      source: "aphorisms",
      lang: "ko",
      text,
      author: asText(data.author?.name) || undefined,
      title: title || undefined,
      day: dateKey(),
      fetchedAt: Date.now(),
      link: /^https:\/\//.test(url) ? url : "https://github.com/jjh2613/aphorisms",
    };
    if (!excludeText || text !== excludeText) return candidate;
  }
  if (candidate) return candidate;
  throw new Error("EMPTY");
}

type MotivationalItem = {
  phrase?: unknown;
  author?: unknown;
};

async function fetchMotivational(excludeText?: string): Promise<Quote> {
  const data = await getJson<MotivationalItem[]>(
    `https://cdn.jsdelivr.net/gh/gomezmig03/MotivationalAPI/ja.json?_=${Date.now()}`,
  );
  if (!Array.isArray(data) || data.length === 0) throw new Error("EMPTY");
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const item = data[Math.floor(Math.random() * data.length)];
    const text = asText(item?.phrase);
    if (!text) continue;
    if (excludeText && text === excludeText) continue;
    return {
      source: "motivational",
      lang: "ja",
      text,
      author: asText(item?.author) || undefined,
      day: dateKey(),
      fetchedAt: Date.now(),
      link: "https://github.com/gomezmig03/MotivationalAPI",
    };
  }
  throw new Error("EMPTY");
}

function isOptionalString(value: unknown, maxLength: number): boolean {
  return value === undefined || (typeof value === "string" && value.length <= maxLength);
}

/** 导入备份、账号同步过来的数据都可能被改坏；这里只放行形状正确的 Quote */
function isQuoteDetails(value: unknown): value is QuoteDetails {
  if (!value || typeof value !== "object") return false;
  const details = value as Record<string, unknown>;
  return (["authorBio", "analysis", "background", "story"] as const).every((key) => {
    const field = details[key];
    return field === undefined || (typeof field === "string" && field.length <= 4000);
  });
}

export function isQuote(value: unknown): value is Quote {
  if (!value || typeof value !== "object") return false;
  const quote = value as Record<string, unknown>;
  return (
    isQuoteSourceId(quote.source) &&
    (quote.lang === "zh" ||
      quote.lang === "en" ||
      quote.lang === "ja" ||
      quote.lang === "ko" ||
      quote.lang === "fr" ||
      quote.lang === "de" ||
      quote.lang === "es") &&
    typeof quote.text === "string" &&
    quote.text.trim().length > 0 &&
    quote.text.length <= 800 &&
    typeof quote.day === "string" &&
    DATE_KEY.test(quote.day) &&
    typeof quote.fetchedAt === "number" &&
    Number.isFinite(quote.fetchedAt) &&
    isOptionalString(quote.translation, 800) &&
    isOptionalString(quote.author, 120) &&
    isOptionalString(quote.title, 200) &&
    isOptionalString(quote.dynasty, 40) &&
    isOptionalString(quote.edition, 10) &&
    (quote.link === undefined || (typeof quote.link === "string" && /^https:\/\//.test(quote.link))) &&
    (quote.details === undefined || isQuoteDetails(quote.details))
  );
}

/**
 * refreshSec = 0 时沿用「当天抓到的还算新鲜」；
 * > 0 时按 fetchedAt 起算的固定间隔判断，跨天也继续用，直到到期再换。
 */
export function isQuoteFresh(
  quote: Quote | null,
  source: QuoteSourceId,
  today: string = dateKey(),
  refreshSec = 0,
  builtinLangs?: BuiltinQuoteLang[],
): boolean {
  if (!quote || quote.source !== source) return false;
  if (source === "builtin") {
    if (!isBuiltinLangEnabled(quote.lang, builtinLangs)) return false;
    // 旧版本遗留、现已从内置库删除的句子（例如筛选前的英文条目）立即失效并换新
    if (!BUILTIN_QUOTE_KEYS.has(`${quote.lang}:${quote.text}`)) return false;
  }
  if (refreshSec <= 0) return quote.day === today;
  const age = Date.now() - quote.fetchedAt;
  return age >= 0 && age < refreshSec * 1000;
}

/** 署名：中文按「朝代 · 作者《篇名》」，英文按「作者 · 作品」；词霸补上句子日期 */
export function quoteCredit(quote: Quote): string {
  if (quote.source === "iciba") {
    const edition = quote.edition && quote.edition !== quote.day ? relativeDayLabel(quote.edition) : "";
    return edition ? `词霸每日一句 · ${edition}` : "词霸每日一句";
  }
  const sourceName = getQuoteSource(quote.source)?.name ?? "";
  const work = quote.title ? (quote.lang === "zh" ? `《${quote.title}》` : quote.title) : "";
  const name = [quote.author, work].filter(Boolean).join(quote.lang === "zh" ? "" : " · ");
  if (name && quote.dynasty) return `${quote.dynasty} · ${name}`;
  return name || sourceName;
}

/** 金句语言的中文/本地标签，用于来源卡片 */
export function quoteLangLabel(lang: QuoteLang | "multi", t: (text: string) => string): string {
  if (lang === "multi") return t("多语言");
  if (lang === "zh") return t("中文");
  if (lang === "en") return "English";
  if (lang === "ja") return "日本語";
  if (lang === "ko") return "한국어";
  if (lang === "fr") return "Français";
  if (lang === "de") return "Deutsch";
  return "Español";
}

export function quoteErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "AbortError") return "请求超时了，检查网络后再试一次。";
    if (error.message === "EMPTY") return "这个来源暂时没有可用的句子，换一个试试。";
    if (error.message.startsWith("HTTP ")) return "来源接口暂时不可用，过一会儿再试。";
  }
  return "没能取到这一句，检查网络后再试一次。";
}
