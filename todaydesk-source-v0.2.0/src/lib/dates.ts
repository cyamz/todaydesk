const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 存储用日期键：YYYY-MM-DD（按本地时区） */
export function dateKey(d: Date = new Date()): string {
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function weekdayLabel(d: Date = new Date()): string {
  return WEEKDAYS[d.getDay()];
}

export function formatFullDate(d: Date = new Date()): string {
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${weekdayLabel(d)}`;
}

/** 问候语按 4 段划分，避免「凌晨好」这种怪表达 */
export function greeting(hour: number): string {
  if (hour < 5) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 13) return "中午好";
  if (hour < 18) return "下午好";
  if (hour < 23) return "晚上好";
  return "该休息了";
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
export function relativeDayLabel(key: string, today: Date = new Date()): string {
  const diff = Math.round((dateOfKey(dateKey(today)).getTime() - dateOfKey(key).getTime()) / 86_400_000);
  if (diff === 0) return "今天";
  if (diff === 1) return "昨天";
  if (diff === 2) return "前天";
  if (diff > 0 && diff <= 7) return `${diff} 天前`;
  const date = dateOfKey(key);
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`;
  return date.getFullYear() === today.getFullYear() ? monthDay : `${date.getFullYear()}年${monthDay}`;
}

/** 分组标题用的短日期：「12月13日 周六」，不是今年则带年份 */
export function shortDateLabel(date: Date, today: Date = new Date()): string {
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`;
  const prefix = date.getFullYear() === today.getFullYear() ? "" : `${date.getFullYear()}年`;
  return `${prefix}${monthDay} ${weekdayLabel(date)}`;
}
