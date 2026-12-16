#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""朝夕扩展图标生成脚本。

改图标只需改本文件后重跑：
    python3 scripts/gen-icons.py
再执行打包（打包脚本会校验尺寸与 PNG 有效性）：
    pnpm pack:ext

设计（与 brand/zhaoxi-mark.svg 同源）：
- 墨色圆角方形底 #141413，圆角 29/128；
- 橙色上半圆「太阳」#d97757，圆心 (64,74)，半径 28；
- 纸色地平线 #faf9f5：x=24..104，y=74..86，圆角 6；
- 4x 超采样后 LANCZOS 缩放，边缘平滑；不依赖网络、不依赖任何字体文件。
"""

from __future__ import annotations

import os

from PIL import Image, ImageDraw

# 输出到项目里的 extension/icons，跟着脚本位置走，换机器或换盘也能直接重跑
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension", "icons")
SIZES = (16, 48, 128)
SS = 4  # 超采样倍率

INK = (20, 20, 19)  # #141413
PAPER = (250, 249, 245)  # #faf9f5
ORANGE = (217, 119, 87)  # #d97757

# 几何按 128x128 画布标注，绘制时等比放大到超采样尺寸
UNIT = 128


def u(value: float, hi: int) -> float:
    return value * hi / UNIT


def build_icon(target: int) -> Image.Image:
    """在 target x target 的画布上画出「旦」标记，返回 RGBA 图。"""
    hi = target * SS
    img = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # 墨色圆角方形底
    draw.rounded_rectangle((0, 0, hi - 1, hi - 1), radius=round(u(29, hi)), fill=INK + (255,))

    # 太阳：上半圆
    cx, cy, r = u(64, hi), u(74, hi), u(28, hi)
    draw.pieslice((cx - r, cy - r, cx + r, cy + r), 180, 360, fill=ORANGE + (255,))

    # 地平线
    draw.rounded_rectangle(
        (round(u(24, hi)), round(u(74, hi)), round(u(104, hi)) - 1, round(u(86, hi)) - 1),
        radius=round(u(6, hi)),
        fill=PAPER + (255,),
    )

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
