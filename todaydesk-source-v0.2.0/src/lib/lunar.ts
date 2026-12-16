// 农历与节气：基于浏览器内置 Intl 中文历（Chrome/V8 全量 ICU 原生支持），
// 不引入任何农历数据包、不请求任何远程接口 —— 不给扩展增加权限，保持可离线。
const LUNAR_FMT = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", { month: "long", day: "numeric" });

const CN_NUM = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

/** 中文数字转数值，覆盖 Intl 会用到的「一」…「十」「十一」「十二」以及别称「正」「冬」「腊」 */
function cnNumber(text: string): number {
  if (text === "正") return 1;
  if (text === "冬") return 11;
  if (text === "腊") return 12;
  if (text === "十") return 10;
  if (text.startsWith("十")) return 10 + CN_NUM.indexOf(text.slice(1));
  const single = CN_NUM.indexOf(text);
  return single > 0 ? single : 0;
}

/**
 * 农历月份数字。Intl 返回「正月」「二月」…「十月」「冬月」「腊月」（较新版本写作
 * 「十一月」「十二月」），闰月带「闰」前缀；认不出时返回 0。
 */
function monthNum(month: string): number {
  const n = cnNumber(month.replace(/^闰/, "").replace(/月$/, ""));
  return n >= 1 && n <= 12 ? n : 0;
}

/** 农历日中文名：初一…初十、十一…十九、二十、廿一…廿九、三十 */
export function lunarDayName(n: number): string {
  if (n <= 0 || n > 30) return "";
  if (n === 10) return "初十";
  if (n === 20) return "二十";
  if (n === 30) return "三十";
  if (n < 10) return `初${CN_NUM[n]}`;
  if (n < 20) return `十${CN_NUM[n - 10]}`;
  return `廿${CN_NUM[n - 20]}`;
}

export type LunarParts = { month: number; day: number; leap: boolean };

const DAY_MS = 86_400_000;

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12, 0, 0, 0);
}

/** 直接取 Intl 的结果。解析失败（极端环境无 ICU）时返回 0，调用方据此隐藏农历信息而不是报错 */
function rawParts(d: Date): LunarParts {
  try {
    const parts = LUNAR_FMT.formatToParts(d);
    const month = parts.find((p) => p.type === "month")?.value ?? "";
    const day = Number.parseInt(parts.find((p) => p.type === "day")?.value ?? "", 10);
    return { month: monthNum(month), day: Number.isFinite(day) ? day : 0, leap: /^闰/.test(month) };
  } catch {
    return { month: 0, day: 0, leap: false };
  }
}

/**
 * 各年春节（正月初一）的公历日期，用于校正 ICU 的农历数据。
 * ICU 在个别年份把春节算晚一天（实测 78.2 把 2027 年正月初一算在 2 月 7 日，实际是 2 月 6 日），
 * 表现为除夕多出一天、整个正月的农历都错后一天。这里只收录核对过的年份，发现新的再补。
 */
const SPRING_FESTIVAL: Record<string, string> = {
  "2025": "01-29",
  "2026": "02-17",
  "2027": "02-06",
  "2028": "01-26",
};

/** 需要整体前移一天的日期范围：含 from，不含 to */
type ShiftFix = { from: number; to: number };
const fixCache = new Map<number, ShiftFix | null>();

/** Intl 给出的某年正月初一；在 1 月 20 日到 2 月底之间找 */
function icuLunarNewYear(year: number): Date | null {
  for (let d = new Date(year, 0, 20, 12); d.getMonth() <= 1; d = addDays(d, 1)) {
    const parts = rawParts(d);
    if (parts.month === 1 && parts.day === 1) return d;
  }
  return null;
}

/** 某年 ICU 的春节比实际晚一天时，返回需要校正的范围；否则返回 null */
function shiftFix(year: number): ShiftFix | null {
  if (fixCache.has(year)) return fixCache.get(year) ?? null;
  let fix: ShiftFix | null = null;
  const expected = SPRING_FESTIVAL[`${year}`];
  if (expected) {
    const [month, day] = expected.split("-").map(Number);
    const truth = new Date(year, month - 1, day, 12);
    const icu = icuLunarNewYear(year);
    if (icu && Math.round((icu.getTime() - truth.getTime()) / DAY_MS) === 1) {
      // ICU 把正月初一定晚了一天，又把正月算短了一天，到下一个月初一两边重新对齐。
      // 所以从真正的初一到下一个月初一之前，取「后一天」的 Intl 结果就是对的
      let next = addDays(icu, 1);
      while (rawParts(next).day !== 1 && next.getTime() < addDays(icu, 32).getTime()) next = addDays(next, 1);
      fix = { from: truth.getTime(), to: next.getTime() };
    }
  }
  fixCache.set(year, fix);
  return fix;
}

/** 指定日期的农历月日。已按核对过的春节日期校正 ICU 的偏差 */
export function lunarParts(d: Date): LunarParts {
  const base = rawParts(d);
  if (base.month === 0) return base;
  const fix = shiftFix(d.getFullYear());
  const noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  if (fix && noon.getTime() >= fix.from && noon.getTime() < fix.to) {
    // 范围内最后一天是被 ICU 漏掉的正月三十
    if (noon.getTime() === addDays(new Date(fix.to), -1).getTime()) return { month: 1, day: 30, leap: false };
    return rawParts(addDays(d, 1));
  }
  return base;
}

const LUNAR_MONTH_LABEL = ["", "正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月"];

/** 日历格子里的农历小字，如「冬月廿二」；闰月前缀保留 */
export function lunarLabel(d: Date): string {
  const { month, day, leap } = lunarParts(d);
  if (!month || !day) return "";
  return `${leap ? "闰" : ""}${LUNAR_MONTH_LABEL[month] ?? ""}${lunarDayName(day)}`;
}

/** 除夕判定：农历日期本身没有「除夕」，规则是次日为正月初一 */
export function isLunarNewYearEve(d: Date): boolean {
  const tomorrow = addDays(d, 1);
  const next = lunarParts(tomorrow);
  return next.month === 1 && next.day === 1;
}

/**
 * 清明日期（寿星公式，21 世纪常数 4.810）：
 * 日 = floor(Y*0.2422 + C) - floor(Y/4)，Y 为年份后两位。
 * 校验：2026→4/5、2027→4/5、2028→4/4，与官方安排一致。
 */
export function qingmingDay(year: number): number {
  const y = year % 100;
  return Math.floor(y * 0.2422 + 4.81) - Math.floor(y / 4);
}
