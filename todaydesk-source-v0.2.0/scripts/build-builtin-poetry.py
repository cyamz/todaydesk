#!/usr/bin/env python3
"""Regenerate src/lib/builtin-poetry.ts from scripts/poetry-selection.json.

The selection itself is hand-curated: famous lines from the five poets' poems
(lmshao/chinese-poetry, MIT) plus Su Shi's ci (larkz-hh/chinese-poetry-annotated,
MIT), each line checked against the original text and normalised to standard
simplified characters. This script only emits the TypeScript module so the
selection file stays the single source of truth.

Usage: python scripts/build-builtin-poetry.py
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SELECTION = ROOT / "scripts" / "poetry-selection.json"
OUT = ROOT / "src" / "lib" / "builtin-poetry.ts"


def main() -> None:
    rows = json.loads(SELECTION.read_text(encoding="utf-8"))
    rows = [(r["text"], r["author"], r["title"], r["dynasty"]) for r in rows]
    lines = [
        "/**",
        " * 古诗词摘句数据（人工精选，请勿手改）。",
        " *",
        " * 数据来源：lmshao/chinese-poetry（简体中文版，MIT License）",
        " * https://github.com/lmshao/chinese-poetry —— 上游 chinese-poetry/chinese-poetry",
        " * 以及 larkz-hh/chinese-poetry-annotated（MIT License）的苏轼词作。",
        " * 筛选：李白 / 杜甫 / 白居易 / 苏轼 / 王维 五家诗与苏轼词中的传诵名句，",
        " * 逐条对照原作核验，文字按通行本统一为规范简体（异体字、旧本异文已校正）；",
        " * 剔除长诗叙事句、挽亡/战乱/生僻字句。共 %d 条。" % len(rows),
        " */",
        "export type BuiltinPoetrySeed = readonly [text: string, author: string, title: string, dynasty: string];",
        "",
        "export const BUILTIN_POETRY: readonly BuiltinPoetrySeed[] = [",
    ]
    for row in rows:
        lines.append("  [%s]," % ", ".join(json.dumps(x, ensure_ascii=False) for x in row))
    lines += ["];", ""]
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {len(rows)} curated poetry lines to {OUT}")


if __name__ == "__main__":
    main()