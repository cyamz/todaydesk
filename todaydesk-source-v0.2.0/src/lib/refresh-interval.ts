/**
 * 自动刷新间隔（秒）。
 * 0 保留产品原来的「每天一换」（按自然日判断），10–21600 为定时刷新区间。
 */
export const MIN_REFRESH_SECONDS = 10;
export const MAX_REFRESH_SECONDS = 6 * 60 * 60;

export const REFRESH_INTERVAL_OPTIONS = [
  { value: 0, label: "每天" },
  { value: 10, label: "10 秒" },
  { value: 30, label: "30 秒" },
  { value: 60, label: "1 分钟" },
  { value: 300, label: "5 分钟" },
  { value: 900, label: "15 分钟" },
  { value: 1800, label: "30 分钟" },
  { value: 3600, label: "1 小时" },
  { value: 7200, label: "2 小时" },
  { value: 14400, label: "4 小时" },
  { value: 21600, label: "6 小时" },
] as const;

/** 导入备份或旧数据里的值也要收敛到可选档位，避免出现下拉框没有对应选项的怪值 */
export function normalizeRefreshSeconds(value: unknown): number {
  if (value === 0) return 0;
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  const seconds = Math.round(value);
  return REFRESH_INTERVAL_OPTIONS.some((option) => option.value === seconds) ? seconds : 0;
}
