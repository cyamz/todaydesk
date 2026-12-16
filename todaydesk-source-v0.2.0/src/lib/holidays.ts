// 中国法定节假日与传统节日。
//
// 数据来源与口径：
// 1. 法定「放假 / 调休上班」日期 = 国务院办公厅通知，硬编码为离线表：
//    · 《国务院办公厅关于2026年部分节假日安排的通知》（2025-11-04 发布）
//    · 《国务院办公厅关于2027年部分节假日安排的通知》（国办发明电〔2026〕10号，2026-11-05 发布）
//    每年 11 月初公布次年安排，届时只需往 HOLIDAY_TABLE 追加一段并重跑 pnpm pack:ext。
// 2. 传统节日（春节/元宵/端午/七夕/中秋/重阳/腊八…）与清明按农历、节气规则实时计算，
//    不依赖硬编码日期，因此不会随年份失效。
// 3. 全部本地计算，运行时不请求任何节假日接口。
import { dateKey } from "./dates";
import { isLunarNewYearEve, lunarParts, qingmingDay } from "./lunar";

type YearRule = {
  /** 放假日区间（含首尾），key 为节日名 */
  off: { name: string; from: string; to: string }[];
  /** 调休上班日 */
  work: string[];
};

const HOLIDAY_TABLE: Record<string, YearRule> = {
  "2026": {
    off: [
      { name: "元旦", from: "2026-01-01", to: "2026-01-03" },
      { name: "春节", from: "2026-02-15", to: "2026-02-23" },
      { name: "清明节", from: "2026-04-04", to: "2026-04-06" },
      { name: "劳动节", from: "2026-05-01", to: "2026-05-05" },
      { name: "端午节", from: "2026-06-19", to: "2026-06-21" },
      { name: "中秋节", from: "2026-09-25", to: "2026-09-27" },
      { name: "国庆节", from: "2026-10-01", to: "2026-10-07" },
    ],
    work: ["2026-01-04", "2026-02-14", "2026-02-28", "2026-05-09", "2026-09-20", "2026-10-10"],
  },
  "2027": {
    off: [
      { name: "元旦", from: "2027-01-01", to: "2027-01-03" },
      { name: "春节", from: "2027-02-05", to: "2027-02-13" },
      { name: "清明节", from: "2027-04-03", to: "2027-04-05" },
      { name: "劳动节", from: "2027-05-01", to: "2027-05-05" },
      { name: "端午节", from: "2027-06-09", to: "2027-06-09" },
      { name: "中秋节", from: "2027-09-15", to: "2027-09-15" },
      { name: "国庆节", from: "2027-10-01", to: "2027-10-07" },
    ],
    work: ["2027-01-31", "2027-02-14", "2027-05-08", "2027-09-26", "2027-10-09"],
  },
};

/** 展开成「日期键 → 节日名」的放假表 */
const OFF_MAP = (() => {
  const map = new Map<string, string>();
  for (const rule of Object.values(HOLIDAY_TABLE)) {
    for (const { name, from, to } of rule.off) {
      const start = new Date(`${from}T12:00:00`);
      const end = new Date(`${to}T12:00:00`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
      for (let d = new Date(start); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)) {
        map.set(dateKey(d), name);
      }
    }
  }
  return map;
})();

const WORK_SET = new Set(Object.values(HOLIDAY_TABLE).flatMap((r) => r.work));

/** 已内置官方安排的年份范围；超出后界面提示需补充（早于它的年份同样没有数据） */
const HOLIDAY_YEARS = Object.keys(HOLIDAY_TABLE).map(Number);
export const HOLIDAY_MIN_YEAR = Math.min(...HOLIDAY_YEARS);
export const HOLIDAY_MAX_YEAR = Math.max(...HOLIDAY_YEARS);
export const HOLIDAY_SOURCE = "国务院办公厅 2026、2027 年节假日安排通知";

/** 农历节日名（按农历月日匹配） */
const LUNAR_FESTIVALS: { month: number; day: number; name: string }[] = [
  { month: 1, day: 1, name: "春节" },
  { month: 1, day: 15, name: "元宵节" },
  { month: 2, day: 2, name: "龙抬头" },
  { month: 3, day: 3, name: "上巳节" },
  { month: 5, day: 5, name: "端午节" },
  { month: 7, day: 7, name: "七夕节" },
  { month: 7, day: 15, name: "中元节" },
  { month: 8, day: 15, name: "中秋节" },
  { month: 9, day: 9, name: "重阳节" },
  { month: 12, day: 8, name: "腊八节" },
];

/** 公历固定节日 */
const SOLAR_FESTIVALS: { month: number; day: number; name: string }[] = [
  { month: 1, day: 1, name: "元旦" },
  { month: 3, day: 8, name: "妇女节" },
  { month: 5, day: 1, name: "劳动节" },
  { month: 5, day: 4, name: "青年节" },
  { month: 6, day: 1, name: "儿童节" },
  { month: 7, day: 1, name: "建党节" },
  { month: 8, day: 1, name: "建军节" },
  { month: 9, day: 10, name: "教师节" },
  { month: 10, day: 1, name: "国庆节" },
  { month: 12, day: 25, name: "圣诞节" },
];

export type DayMeta = {
  key: string;
  /** 法定放假时的节日名，如「国庆节」 */
  holiday?: string;
  /** 调休上班日（原本是周末但要上班） */
  workday: boolean;
  /** 传统/公历节日名，如「中秋节」 */
  festival?: string;
  /** 当天是否休息：法定放假，或未被调休占用的周末 */
  rest: boolean;
  isWeekend: boolean;
  /** 该年份是否有官方安排数据（用于提示用户补充） */
  covered: boolean;
};

export function dayMeta(d: Date): DayMeta {
  const key = dateKey(d);
  const holiday = OFF_MAP.get(key);
  const workday = WORK_SET.has(key);
  const isWeekend = d.getDay() === 0 || d.getDay() === 6;

  const lunar = lunarParts(d);
  let festival = LUNAR_FESTIVALS.find((f) => f.month === lunar.month && f.day === lunar.day && !lunar.leap)?.name;
  if (!festival && isLunarNewYearEve(d)) festival = "除夕";
  if (!festival && d.getMonth() === 3 && d.getDate() === qingmingDay(d.getFullYear())) festival = "清明节";
  if (!festival) festival = SOLAR_FESTIVALS.find((f) => f.month === d.getMonth() + 1 && f.day === d.getDate())?.name;

  return {
    key,
    holiday,
    workday,
    festival,
    rest: holiday ? true : workday ? false : isWeekend,
    isWeekend,
    covered: d.getFullYear() >= HOLIDAY_MIN_YEAR && d.getFullYear() <= HOLIDAY_MAX_YEAR,
  };
}

export function dayMetaOfKey(key: string): DayMeta {
  return dayMeta(new Date(`${key}T12:00:00`));
}

/** 某月距下一个法定假期还有几天 */
export function nextHoliday(from: Date): { name: string; days: number } | null {
  for (let i = 1; i <= 120; i += 1) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12);
    const meta = dayMeta(d);
    if (meta.holiday) return { name: meta.holiday, days: i };
  }
  return null;
}
