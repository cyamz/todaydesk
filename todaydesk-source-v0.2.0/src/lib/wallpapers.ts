/**
 * 内置壁纸预设：全部是纯 CSS 渐变，不引用任何远程资源。
 * 这样扩展可以完全离线运行，也符合商店对「无远程代码/资源」的审核偏好。
 */

export type WallpaperPreset = {
  id: string;
  name: string;
  light: string;
  dark: string;
  /** 设置面板色板小图 */
  swatch: string;
};

export const WALLPAPERS: WallpaperPreset[] = [
  {
    id: "dawn",
    name: "破晓",
    light:
      "radial-gradient(110% 80% at 14% 6%, #ffe3c4 0%, rgba(255,227,196,0) 58%), radial-gradient(90% 70% at 86% 14%, #ffd3d8 0%, rgba(255,211,216,0) 55%), linear-gradient(165deg, #fffaf4 0%, #f2f1f8 100%)",
    dark: "radial-gradient(110% 80% at 14% 6%, #4a2f36 0%, rgba(74,47,54,0) 58%), radial-gradient(90% 70% at 86% 14%, #3a2b4d 0%, rgba(58,43,77,0) 55%), linear-gradient(165deg, #12111a 0%, #0d0f16 100%)",
    swatch: "linear-gradient(135deg, #ffd9b0, #f7a8a0)",
  },
  {
    id: "ocean",
    name: "深海",
    light:
      "radial-gradient(120% 85% at 18% 10%, #d5ecff 0%, rgba(213,236,255,0) 60%), radial-gradient(85% 65% at 82% 22%, #d9f5f0 0%, rgba(217,245,240,0) 55%), linear-gradient(170deg, #f7fbff 0%, #eaf0f7 100%)",
    dark: "radial-gradient(120% 85% at 18% 10%, #1d3b57 0%, rgba(29,59,87,0) 60%), radial-gradient(85% 65% at 82% 22%, #164046 0%, rgba(22,64,70,0) 55%), linear-gradient(170deg, #0b1420 0%, #0a1017 100%)",
    swatch: "linear-gradient(135deg, #a8d8f5, #7fd6c8)",
  },
  {
    id: "pine",
    name: "松林",
    light:
      "radial-gradient(115% 80% at 20% 8%, #dcf0dc 0%, rgba(220,240,220,0) 58%), radial-gradient(80% 60% at 84% 26%, #eef7d8 0%, rgba(238,247,216,0) 55%), linear-gradient(168deg, #f8fbf6 0%, #eef2ec 100%)",
    dark: "radial-gradient(115% 80% at 20% 8%, #1f3a2b 0%, rgba(31,58,43,0) 58%), radial-gradient(80% 60% at 84% 26%, #2c3a1e 0%, rgba(44,58,30,0) 55%), linear-gradient(168deg, #0c1410 0%, #0a100c 100%)",
    swatch: "linear-gradient(135deg, #b7dcc0, #d8e6a8)",
  },
  {
    id: "dusk",
    name: "暮紫",
    light:
      "radial-gradient(110% 80% at 16% 8%, #ece0ff 0%, rgba(236,224,255,0) 58%), radial-gradient(90% 70% at 88% 18%, #ffdcec 0%, rgba(255,220,236,0) 55%), linear-gradient(165deg, #fbf8ff 0%, #f0eef8 100%)",
    dark: "radial-gradient(110% 80% at 16% 8%, #35264f 0%, rgba(53,38,79,0) 58%), radial-gradient(90% 70% at 88% 18%, #4a2340 0%, rgba(74,35,64,0) 55%), linear-gradient(165deg, #100e1a 0%, #0c0a14 100%)",
    swatch: "linear-gradient(135deg, #cbb3f5, #f5b3d6)",
  },
  {
    id: "paper",
    name: "素纸",
    light:
      "radial-gradient(130% 90% at 50% 0%, #ffffff 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg, #fafafa 0%, #f0f0f1 100%)",
    dark: "radial-gradient(130% 90% at 50% 0%, #1c1c1f 0%, rgba(28,28,31,0) 60%), linear-gradient(180deg, #121214 0%, #0c0c0e 100%)",
    swatch: "linear-gradient(135deg, #f2f2f2, #d8d8da)",
  },
];

export function getWallpaper(id: string): WallpaperPreset {
  return WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
}
