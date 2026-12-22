import { translate, type Language } from "./i18n";

const WEEKDAYS_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_JA = ["日", "月", "火", "水", "木", "金", "土"];
const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];
const WEEKDAYS_FR = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const WEEKDAYS_DE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const WEEKDAYS_ES = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FR = [
  "janv.", "févr.", "mars", "avr.", "mai", "juin",
  "juil.", "août", "sept.", "oct.", "nov.", "déc.",
];
const MONTHS_DE = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];
const MONTHS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** 存储用日期键：YYYY-MM-DD（按本地时区） */
export function dateKey(d: Date = new Date()): string {
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function weekdayLabel(d: Date = new Date(), lang: Language = "zh-CN"): string {
  if (lang === "en") return WEEKDAYS_EN[d.getDay()];
  if (lang === "ja") return WEEKDAYS_JA[d.getDay()];
  if (lang === "ko") return WEEKDAYS_KO[d.getDay()];
  if (lang === "fr") return WEEKDAYS_FR[d.getDay()];
  if (lang === "de") return WEEKDAYS_DE[d.getDay()];
  if (lang === "es") return WEEKDAYS_ES[d.getDay()];
  return translate(lang, WEEKDAYS_ZH[d.getDay()]);
}

export function formatFullDate(d: Date = new Date(), lang: Language = "zh-CN"): string {
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const week = weekdayLabel(d, lang);
  if (lang === "en") return `${MONTHS_EN[d.getMonth()]} ${day}, ${y} · ${week}`;
  if (lang === "fr") return `${day} ${MONTHS_FR[d.getMonth()]} ${y} · ${week}`;
  if (lang === "de") return `${day}. ${MONTHS_DE[d.getMonth()]} ${y} · ${week}`;
  if (lang === "es") return `${day} de ${MONTHS_ES[d.getMonth()]} de ${y} · ${week}`;
  if (lang === "ko") return `${y}년 ${m}월 ${day}일 · ${week}`;
  return `${y} 年 ${m} 月 ${day} 日 · ${week}`;
}

/** 问候语按 4 段划分，避免「凌晨好」这种怪表达 */
export function greeting(hour: number, lang: Language = "zh-CN"): string {
  if (hour < 5) return translate(lang, "夜深了");
  if (hour < 11) return translate(lang, "早上好");
  if (hour < 13) return translate(lang, "中午好");
  if (hour < 18) return translate(lang, "下午好");
  if (hour < 23) return translate(lang, "晚上好");
  return translate(lang, "该休息了");
}

/** 一年中的第几天 / 总天数，用于年度进度。向下取整：12 月 31 日过了中午不能多算一天 */
export function yearProgress(d: Date = new Date()): { done: number; total: number } {
  const start = new Date(d.getFullYear(), 0, 1);
  const end = new Date(d.getFullYear() + 1, 0, 1);
  const total = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  const done = Math.floor((d.getTime() - start.getTime()) / 86_400_000) + 1;
  return { done, total };
}

/** 本周进度：周一为一周起点 */
export function weekProgress(d: Date = new Date()): number {
  const idx = (d.getDay() + 6) % 7;
  return Math.round(((idx + (d.getHours() / 24)) / 7) * 100);
}

export function pad2(n: number): string {
  return `${n}`.padStart(2, "0");
}

/** 日期键对应的 Date。取当天中午 12 点，避开昼夜长度不一致带来的取整误差 */
export function dateOfKey(key: string): Date {
  return new Date(`${key}T12:00:00`);
}

/** 相对说法：今天 / 昨天 / 前天 / N 天前；更早给「M月D日」，不是今年则带年份 */
export function relativeDayLabel(key: string, today: Date = new Date(), lang: Language = "zh-CN"): string {
  const diff = Math.round((dateOfKey(dateKey(today)).getTime() - dateOfKey(key).getTime()) / 86_400_000);
  if (diff === 0) return translate(lang, "今天");
  if (diff === 1) return translate(lang, "昨天");
  if (diff === 2) return translate(lang, "前天");
  if (diff > 0 && diff <= 7) return translate(lang, "{n} 天前", { n: diff });
  const date = dateOfKey(key);
  const md = translate(lang, "{m}月{d}日", { m: date.getMonth() + 1, d: date.getDate() });
  return date.getFullYear() === today.getFullYear() ? md : translate(lang, "{y}年{m}", { y: date.getFullYear(), m: md });
}

/** 分组标题用的短日期：「12月13日 周六」，不是今年则带年份 */
export function shortDateLabel(date: Date, today: Date = new Date(), lang: Language = "zh-CN"): string {
  const md = translate(lang, "{m}月{d}日", { m: date.getMonth() + 1, d: date.getDate() });
  const prefix = date.getFullYear() === today.getFullYear() ? "" : translate(lang, "{y}年", { y: date.getFullYear() });
  return `${prefix}${md} ${weekdayLabel(date, lang)}`;
}
