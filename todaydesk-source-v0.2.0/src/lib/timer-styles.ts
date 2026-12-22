// 专注倒计时数字的可选艺术样式。样式在 styles.css 的 .td-timer--* 里实现，
// 这里只维护 id、中文名与展示顺序，设置页和计时器共用。
export type TimerStyleId = "plain" | "neon" | "aurora" | "outline" | "script" | "serif" | "digital" | "pop";

export type TimerStyleOption = {
  id: TimerStyleId;
  label: string;
};

export const TIMER_STYLES: TimerStyleOption[] = [
  { id: "plain", label: "简约" },
  { id: "neon", label: "霓虹" },
  { id: "aurora", label: "极光渐变" },
  { id: "outline", label: "空心描边" },
  { id: "script", label: "手写花体" },
  { id: "serif", label: "古典鎏金" },
  { id: "digital", label: "复古液晶" },
  { id: "pop", label: "波普立体" },
];

export function isTimerStyle(value: unknown): value is TimerStyleId {
  return typeof value === "string" && TIMER_STYLES.some((item) => item.id === value);
}

/** 返回安全的样式类名；未知值退回简约样式 */
export function timerStyleClass(id: unknown): string {
  return isTimerStyle(id) ? `td-timer--${id}` : "td-timer--plain";
}
