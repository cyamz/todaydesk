// 面板框体样式：颜色（黑 / 白 / 跟随主题）与毛玻璃强度，独立于页面主题。
export type PanelTone = "dark" | "light" | "auto";
export type PanelBlur = 0 | 8 | 24 | 40;

export const PANEL_TONE_OPTIONS: { value: PanelTone; label: string }[] = [
  { value: "dark", label: "黑色" },
  { value: "light", label: "白色" },
  { value: "auto", label: "跟随主题" },
];

export const PANEL_BLUR_OPTIONS: { value: PanelBlur; label: string }[] = [
  { value: 0, label: "关闭" },
  { value: 8, label: "轻薄" },
  { value: 24, label: "标准" },
  { value: 40, label: "浓郁" },
];

export function isPanelTone(value: unknown): value is PanelTone {
  return value === "dark" || value === "light" || value === "auto";
}

export function isPanelBlur(value: unknown): value is PanelBlur {
  return value === 0 || value === 8 || value === 24 || value === 40;
}
