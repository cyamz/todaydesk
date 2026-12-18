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
import { BUILTIN_POETRY } from "./builtin-poetry";
import { BUILTIN_ENGLISH } from "./builtin-english";

export type QuoteSourceId = "builtin" | "iciba" | "jinrishici" | "hitokoto";

export type QuoteSourceKind = "offline" | "daily" | "random";

export type QuoteSource = {
  id: QuoteSourceId;
  name: string;
  blurb: string;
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

export type QuoteLang = "zh" | "en";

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
};

export const QUOTE_SOURCES: QuoteSource[] = [
  {
    id: "builtin",
    name: "内置摘句",
    blurb: "完全离线的中英金句与古诗词，每天轮换一句",
    kind: "offline",
    refreshable: true,
    license: "内置 · 无需联网",
    swatch: "linear-gradient(135deg, #6f604d, #383128)",
  },
  {
    id: "iciba",
    name: "词霸每日一句",
    blurb: "英文短句与中文译句，来自金山词霸的每日一句",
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
    kind: "random",
    refreshable: true,
    license: "一言 Hitokoto · 公开接口",
    homepage: "https://hitokoto.cn/",
    swatch: "linear-gradient(135deg, #9a5a44, #542c21)",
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
 * 内置摘句分三部分：52 条手写中英短句；从 chinese-poetry 简体版（MIT）筛选的
 * 5000 条五言/七言古诗词摘句（builtin-poetry.ts）；从 c2p-cmd/Good-Quotes-Authors
 * （MIT）筛选的 5000 条英文名言（builtin-english.ts）。
 * 手写的英文条目与内置英文名言均带中文译文（后者为机器翻译，仅供参考）。
 */
const BUILTIN_QUOTES: SeedQuote[] = [
  {
    lang: "en",
    text: "Stay hungry, stay foolish.",
    translation: "求知若饥，虚心若愚。",
    author: "Steve Jobs",
  },
  {
    lang: "en",
    text: "The only way to do great work is to love what you do.",
    translation: "成就伟业的唯一途径，是热爱你所做的事。",
    author: "Steve Jobs",
  },
  {
    lang: "en",
    text: "It always seems impossible until it's done.",
    translation: "事情在做成之前，总显得不可能。",
    author: "Nelson Mandela",
  },
  {
    lang: "en",
    text: "Well begun is half done.",
    translation: "良好的开端，是成功的一半。",
    author: "Aristotle",
  },
  {
    lang: "en",
    text: "Knowing yourself is the beginning of all wisdom.",
    translation: "认识自己，是一切智慧的开端。",
    author: "Aristotle",
  },
  {
    lang: "en",
    text: "Happiness depends upon ourselves.",
    translation: "幸福，取决于我们自己。",
    author: "Aristotle",
  },
  {
    lang: "en",
    text: "Simplicity is the ultimate sophistication.",
    translation: "至简，即是至臻。",
    author: "Leonardo da Vinci",
  },
  {
    lang: "en",
    text: "The journey of a thousand miles begins with a single step.",
    translation: "千里之行，始于足下。",
    author: "Lao Tzu",
    title: "Tao Te Ching",
  },
  {
    lang: "en",
    text: "The future belongs to those who believe in the beauty of their dreams.",
    translation: "未来属于那些相信梦想之美的人。",
    author: "Eleanor Roosevelt",
  },
  {
    lang: "en",
    text: "Do what you can, with what you have, where you are.",
    translation: "立足当下，用手头所有，做你能做的事。",
    author: "Theodore Roosevelt",
  },
  {
    lang: "en",
    text: "Life is like riding a bicycle. To keep your balance, you must keep moving.",
    translation: "生活就像骑自行车，要保持平衡，就得不断前行。",
    author: "Albert Einstein",
  },
  {
    lang: "en",
    text: "Genius is one percent inspiration and ninety-nine percent perspiration.",
    translation: "天才是百分之一的灵感，加上百分之九十九的汗水。",
    author: "Thomas Edison",
  },
  {
    lang: "en",
    text: "Courage is not the absence of fear, but the triumph over it.",
    translation: "勇气不是没有恐惧，而是战胜恐惧。",
    author: "Nelson Mandela",
  },
  {
    lang: "en",
    text: "Nothing great was ever achieved without enthusiasm.",
    translation: "没有热情，成就不了任何伟业。",
    author: "Ralph Waldo Emerson",
  },
  {
    lang: "en",
    text: "Light tomorrow with today.",
    translation: "用今天，照亮明天。",
    author: "Elizabeth Barrett Browning",
  },
  {
    lang: "en",
    text: "Fall seven times, stand up eight.",
    translation: "跌倒七次，第八次也要站起来。",
    author: "Japanese proverb",
  },
  {
    lang: "en",
    text: "A smooth sea never made a skilled sailor.",
    translation: "平静的海面，练不出好水手。",
    author: "English proverb",
  },
  {
    lang: "en",
    text: "The best time to plant a tree was twenty years ago. The second best time is now.",
    translation: "种一棵树最好的时间是二十年前，其次是现在。",
    author: "Chinese proverb",
  },
  {
    lang: "en",
    text: "We are all in the gutter, but some of us are looking at the stars.",
    translation: "我们都身处阴沟，但仍有人仰望星空。",
    author: "Oscar Wilde",
    title: "Lady Windermere's Fan",
  },
  {
    lang: "en",
    text: "Still I rise.",
    translation: "我仍将奋起。",
    author: "Maya Angelou",
    title: "Still I Rise",
  },
  {
    lang: "en",
    text: "The best way to predict the future is to create it.",
    translation: "预测未来最好的方式，就是创造未来。",
    author: "Peter Drucker",
  },
  {
    lang: "en",
    text: "Dream big and dare to fail.",
    translation: "心怀大梦，敢于失败。",
    author: "Norman Vaughan",
  },
  {
    lang: "en",
    text: "Action is the foundational key to all success.",
    translation: "行动，是一切成功的基石。",
    author: "Pablo Picasso",
  },
  {
    lang: "en",
    text: "Rome wasn't built in a day.",
    translation: "罗马不是一天建成的。",
    author: "English proverb",
  },
  {
    lang: "en",
    text: "Where there is a will, there is a way.",
    translation: "有志者，事竟成。",
    author: "English proverb",
  },
  {
    lang: "en",
    text: "The pen is mightier than the sword.",
    translation: "笔，胜于剑。",
    author: "Edward Bulwer-Lytton",
  },
  {
    lang: "en",
    text: "Everything you can imagine is real.",
    translation: "你所能想象的一切，都是真实的。",
    author: "Pablo Picasso",
  },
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

/** FNV-1a：把日期键稳定地映射到一条摘句，同一台设备、同一天始终是同一句 */
function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** 取当天的内置摘句；offset 用于「换一句」时错开一位 */
export function pickBuiltinQuote(day: string, offset = 0, excludeText?: string): Quote {
  const start = hashString(day) + offset;
  for (let step = 0; step < BUILTIN_QUOTES.length; step += 1) {
    const seed = BUILTIN_QUOTES[(start + step) % BUILTIN_QUOTES.length];
    if (excludeText && seed.text === excludeText) continue;
    return { ...seed, source: "builtin", day, fetchedAt: Date.now() };
  }
  return {
    ...BUILTIN_QUOTES[start % BUILTIN_QUOTES.length],
    source: "builtin",
    day,
    fetchedAt: Date.now(),
  };
}

export function builtinQuoteCount(): number {
  return BUILTIN_QUOTES.length;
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
};

export async function fetchQuote(source: QuoteSourceId, options: FetchQuoteOptions = {}): Promise<Quote> {
  if (source === "builtin") {
    const offset = options.fresh ? Math.floor(Math.random() * BUILTIN_QUOTES.length) : 0;
    return pickBuiltinQuote(dateKey(), offset, options.excludeText);
  }
  if (source === "iciba") return fetchIciba(options.fresh === true);
  if (source === "jinrishici") return fetchJinrishici();
  return fetchHitokoto(options.excludeText);
}

function isOptionalString(value: unknown, maxLength: number): boolean {
  return value === undefined || (typeof value === "string" && value.length <= maxLength);
}

/** 导入备份、账号同步过来的数据都可能被改坏；这里只放行形状正确的 Quote */
export function isQuote(value: unknown): value is Quote {
  if (!value || typeof value !== "object") return false;
  const quote = value as Record<string, unknown>;
  return (
    isQuoteSourceId(quote.source) &&
    (quote.lang === "zh" || quote.lang === "en") &&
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
    (quote.link === undefined || (typeof quote.link === "string" && /^https:\/\//.test(quote.link)))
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
): boolean {
  if (!quote || quote.source !== source) return false;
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

export function quoteErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "AbortError") return "请求超时了，检查网络后再试一次。";
    if (error.message === "EMPTY") return "这个来源暂时没有可用的句子，换一个试试。";
    if (error.message.startsWith("HTTP ")) return "来源接口暂时不可用，过一会儿再试。";
  }
  return "没能取到这一句，检查网络后再试一次。";
}
