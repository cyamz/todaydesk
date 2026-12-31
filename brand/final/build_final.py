import os

HERE = os.path.dirname(os.path.abspath(__file__))
FINAL = HERE

INK = "#141413"
CREAM = "#faf9f5"
ORANGE = "#d97757"

FONT_CN = "'PingFang SC','Microsoft YaHei','Hiragino Sans GB','Noto Sans SC',sans-serif"


def icon_inner(tile=INK, z=CREAM, sun=ORANGE):
    return (
        f'<rect width="128" height="128" rx="29" fill="{tile}"/>'
        f'<rect x="32" y="40" width="64" height="15" fill="{z}"/>'
        f'<rect x="32" y="73" width="64" height="15" fill="{z}"/>'
        f'<polygon points="84,55 96,55 44,73 32,73" fill="{z}"/>'
        f'<path d="M54 40 a13 13 0 0 1 26 0 z" fill="{sun}"/>'
    )


def wordmark(ink, sand, animated, idpre="zx", cx=144, cy=42, sc=0.3929):
    """Full ZHAO+hourglass+I wordmark, local coords 0..591 x -5..117."""
    letters = (
        f'<path d="M0 0 H83 V23 L30 89 H83 V112 H0 V89 L53 23 H0 Z" fill="{ink}"/>'
        f'<path d="M105 0 H129 V44.5 H168 V0 H192 V112 H168 V67.5 H129 V112 H105 Z" fill="{ink}"/>'
        f'<path fill-rule="evenodd" d="M247 0 H278 L316 112 H291 L286 90 H239 L234 112 H209 Z M262.5 28 L245 68 H280 Z" fill="{ink}"/>'
        f'<circle cx="380.5" cy="56" r="45.25" fill="none" stroke="{ink}" stroke-width="24.5"/>'
        f'<rect x="570" y="0" width="25" height="112" fill="{ink}"/>'
    )
    if animated:
        top = f'<polygon class="zx-top" points="10,11 76,11 45,61 41,61" fill="{sand}"/>'
        bottom = f'<polygon class="zx-bottom" points="41,61 45,61 76,111 10,111" fill="{sand}"/>'
        stream = (
            f'<g class="zx-stream-wrap"><line class="zx-stream" x1="43" y1="58" x2="43" y2="112" '
            f'stroke="{sand}" stroke-width="4.2" stroke-dasharray="5 7"/></g>'
            f'<circle class="zx-grain g1" cx="43" cy="0" r="2.4" fill="{sand}"/>'
            f'<circle class="zx-grain g2" cx="43" cy="0" r="2.4" fill="{sand}"/>'
            f'<circle class="zx-grain g3" cx="43" cy="0" r="2.4" fill="{sand}"/>'
        )
    else:
        top = (
            f'<polygon points="10,11 76,11 45,61 41,61" fill="{sand}" '
            f'transform="translate(43 60.5) scale(1 .56) translate(-43 -60.5)"/>'
        )
        bottom = (
            f'<polygon points="41,61 45,61 76,111 10,111" fill="{sand}" '
            f'transform="translate(43 111) scale(1 .36) translate(-43 -111)"/>'
        )
        stream = (
            f'<line x1="43" y1="58" x2="43" y2="94" stroke="{sand}" stroke-width="4.2" '
            f'stroke-dasharray="5 7" opacity=".95"/>'
            f'<circle cx="43" cy="78" r="2.4" fill="{sand}"/>'
            f'<circle cx="43" cy="98" r="2.4" fill="{sand}"/>'
        )
    hourglass = (
        f'<g transform="translate(458 -5)">'
        f'<path fill-rule="evenodd" d="M0 0 H86 L48 61 L86 122 H0 L38 61 Z M10 11 H76 L45 61 L76 111 H10 L41 61 Z" fill="{ink}"/>'
        f'<clipPath id="{idpre}-chamber"><path d="M10 11 H76 L45 61 L76 111 H10 L41 61 Z"/></clipPath>'
        f'<g clip-path="url(#{idpre}-chamber)">{top}{bottom}{stream}</g>'
        f'</g>'
    )
    return f'<g transform="translate({cx} {cy}) scale({sc})">{letters}{hourglass}</g>'


def wordmark_css(scope=""):
    return """
  .zx-top{transform-box:fill-box;transform-origin:50% 100%;animation:zx-drain 3.8s cubic-bezier(.4,0,.6,1) infinite}
  .zx-bottom{transform-box:fill-box;transform-origin:50% 100%;animation:zx-fill 3.8s cubic-bezier(.4,0,.6,1) infinite}
  .zx-stream-wrap{opacity:0;animation:zx-flow 3.8s linear infinite}
  .zx-stream{animation:zx-dash .5s linear infinite}
  .zx-grain{opacity:0;animation:zx-fall 1.05s linear infinite}
  .zx-grain.g1{animation-delay:.05s}
  .zx-grain.g2{animation-delay:.4s}
  .zx-grain.g3{animation-delay:.75s}
  @keyframes zx-drain{0%{transform:scaleY(1);opacity:1}70%{transform:scaleY(.1)}86%{transform:scaleY(.1);opacity:1}92%{opacity:0}93%{transform:scaleY(1);opacity:0}100%{transform:scaleY(1);opacity:1}}
  @keyframes zx-fill{0%{transform:scaleY(0);opacity:1}70%{transform:scaleY(.9);opacity:1}86%{transform:scaleY(.9);opacity:1}92%{opacity:0}93%{transform:scaleY(0);opacity:0}100%{transform:scaleY(0);opacity:1}}
  @keyframes zx-flow{0%{opacity:0}6%{opacity:1}68%{opacity:1}74%{opacity:0}100%{opacity:0}}
  @keyframes zx-dash{to{stroke-dashoffset:-24}}
  @keyframes zx-fall{0%{transform:translateY(60px);opacity:0}8%{opacity:1}78%{opacity:1}90%{transform:translateY(108px);opacity:0}100%{transform:translateY(108px);opacity:0}}
  @media (prefers-reduced-motion:reduce){.zx-top,.zx-bottom,.zx-stream-wrap,.zx-stream,.zx-grain{animation:none}.zx-stream-wrap,.zx-grain{opacity:0}}
"""


def wrap_svg(width, height, viewbox, body, title, aria, css=""):
    style = f"<style>{css}</style>" if css else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="{viewbox}" '
        f'role="img" aria-label="{aria}">\n  <title>{title}</title>{style}\n  {body}\n</svg>\n'
    )


def lockup_horizontal(ink, sand, tile, z, animated, idpre="zx"):
    body = (
        f'<g transform="translate(8 8) scale(0.875)">{icon_inner(tile, z, ORANGE)}</g>'
        + wordmark(ink, sand, animated, idpre, cx=144, cy=42, sc=0.3929)
    )
    return wrap_svg(392, 128, "0 0 392 128", body, "朝夕 · ZHAOXI · 横向组合标识",
                    "朝夕 ZHAOXI — Z·晨线图标 与 沙漏 X 字标 的组合", wordmark_css() if animated else "")


# 1) primary horizontal animated (ink on light / transparent)
open(os.path.join(FINAL, "zhaoxi-logo.svg"), "w", encoding="utf-8").write(
    lockup_horizontal(INK, ORANGE, INK, CREAM, True, "zxA"))

# 2) primary horizontal static
open(os.path.join(FINAL, "zhaoxi-logo-static.svg"), "w", encoding="utf-8").write(
    lockup_horizontal(INK, ORANGE, INK, CREAM, False, "zxS"))

# 3) inverse horizontal animated (cream on dark)
open(os.path.join(FINAL, "zhaoxi-logo-inverse.svg"), "w", encoding="utf-8").write(
    lockup_horizontal(CREAM, ORANGE, CREAM, INK, True, "zxI"))

# 4) icon only
icon_svg = wrap_svg(128, 128, "0 0 128 128", icon_inner(INK, CREAM, ORANGE),
                    "朝夕 · Z·晨线 图标", "朝夕 ZHAOXI — Z·晨线 图标")
open(os.path.join(FINAL, "zhaoxi-icon.svg"), "w", encoding="utf-8").write(icon_svg)

# 5) wordmark only, animated (for large display / motion study)
wm_body = wordmark(INK, ORANGE, True, "zxW", cx=0, cy=0, sc=1)
wm_svg = wrap_svg(600, 128, "0 -7 600 130", wm_body, "朝夕 · ZHAOXI · 沙漏 X 字标（动态）",
                  "朝夕 ZHAOXI — 沙漏 X 字标，X 位为正在漏砂的沙漏", wordmark_css())
open(os.path.join(FINAL, "zhaoxi-wordmark.svg"), "w", encoding="utf-8").write(wm_svg)

# 6) bilingual horizontal: icon + 朝夕 + animated wordmark
bi_body = (
    f'<g transform="translate(8 8) scale(0.875)">{icon_inner(INK, CREAM, ORANGE)}</g>'
    f'<text x="144" y="60" font-size="42" letter-spacing="8" fill="{INK}" '
    f'style="font-family:{FONT_CN}">朝夕</text>'
    + wordmark(INK, ORANGE, True, "zxB", cx=145, cy=80, sc=0.2679)
)
bi_svg = wrap_svg(336, 128, "0 0 336 128", bi_body, "朝夕 · ZHAOXI · 双语横向组合",
                  "朝夕 ZHAOXI — 双语横向组合标识，沙漏 X 动态字标", wordmark_css())
open(os.path.join(FINAL, "zhaoxi-logo-bilingual.svg"), "w", encoding="utf-8").write(bi_svg)

# 7) stacked: icon above animated wordmark
st_body = (
    f'<g transform="translate(114 16) scale(0.875)">{icon_inner(INK, CREAM, ORANGE)}</g>'
    + wordmark(INK, ORANGE, True, "zxT", cx=20, cy=148.5, sc=0.5076)
)
st_svg = wrap_svg(340, 228, "0 0 340 228", st_body, "朝夕 · ZHAOXI · 竖向组合",
                  "朝夕 ZHAOXI — 竖向组合标识，图标在上、沙漏 X 字标在下", wordmark_css())
open(os.path.join(FINAL, "zhaoxi-logo-stacked.svg"), "w", encoding="utf-8").write(st_svg)

print("built final svgs in", FINAL)
