#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""朝夕扩展图标生成脚本（I · 沙漏）。

改图标只需改本文件后重跑：
    python3 scripts/gen-icons.py
再执行打包（打包脚本会校验尺寸与 PNG 有效性）：
    pnpm pack:ext

设计（与 brand/redesign-2026-12-31/final/svg/09-sha-lou.svg 同源）：
- 墨色圆角方形底 #141413，圆角 58/256；
- 上半碗（朝）#d97757：半圆弧 (76,50)..(180,50) 下凸，半径 52；
- 中间一粒橙（此刻）#d97757：圆心 (128,128)，半径 14；
- 下半堆（夕）#faf9f5：半圆弧 (76,206)..(180,206) 上凸，半径 52；
- 4x 超采样后 LANCZOS 缩放，边缘平滑；不依赖网络、不依赖任何字体文件。
"""

from __future__ import annotations

import os

from PIL import Image, ImageDraw

# 输出到项目里的 extension/icons，跟着脚本位置走，换机器或换盘也能直接重跑
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension", "icons")
SIZES = (16, 32, 48, 128)
SS = 4  # 超采样倍率

INK = (20, 20, 19)  # #141413
PAPER = (250, 249, 245)  # #faf9f5
ORANGE = (217, 119, 87)  # #d97757

# 几何按 256x256 画布标注，绘制时等比放大到超采样尺寸
UNIT = 256


def u(value: float, hi: int) -> float:
    return value * hi / UNIT


def build_icon(target: int) -> Image.Image:
    """在 target x target 的画布上画出「沙漏」标记，返回 RGBA 图。"""
    hi = target * SS
    img = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # 墨色圆角方形底
    draw.rounded_rectangle((0, 0, hi - 1, hi - 1), radius=round(u(58, hi)), fill=INK + (255,))

    # 上半碗（朝）：下凸半圆
    cx, top_y, r = u(128, hi), u(50, hi), u(52, hi)
    draw.pieslice((cx - r, top_y - r, cx + r, top_y + r), 0, 180, fill=ORANGE + (255,))

    # 中间一粒橙（此刻）
    dot_r = u(14, hi)
    draw.ellipse((cx - dot_r, cx - dot_r, cx + dot_r, cx + dot_r), fill=ORANGE + (255,))

    # 下半堆（夕）：上凸半圆
    bot_y = u(206, hi)
    draw.pieslice((cx - r, bot_y - r, cx + r, bot_y + r), 180, 360, fill=PAPER + (255,))

    return img.resize((target, target), Image.LANCZOS)


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    for size in SIZES:
        path = os.path.join(OUT_DIR, f"icon{size}.png")
        icon = build_icon(size).convert("RGBA")
        icon.save(path, "PNG")
        print(f"OK {os.path.abspath(path)}  {icon.width}x{icon.height}  RGBA")


if __name__ == "__main__":
    main()
