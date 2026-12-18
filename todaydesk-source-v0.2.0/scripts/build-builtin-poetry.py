#!/usr/bin/env python3
"""Regenerate src/lib/builtin-poetry.ts from lmshao/chinese-poetry (MIT).

Usage: python scripts/build-builtin-poetry.py
"""

import json
import random
import re
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

POETS = {"libai": "李白", "dufu": "杜甫", "baijuyi": "白居易", "sushi": "苏轼", "wangwei": "王维"}
BASE = "https://raw.githubusercontent.com/lmshao/chinese-poetry/master/poetry/"
PATHS = {"libai": "L/李白.json", "dufu": "D/杜甫.json", "baijuyi": "B/白居易.json", "sushi": "S/苏轼.json", "wangwei": "W/王维.json"}
COUPLET = re.compile(r"^[\u4e00-\u9fff]{5,7}[，。！？；][\u4e00-\u9fff]{5,7}[。！？]$")
OUT = Path(__file__).resolve().parent.parent / "src" / "lib" / "builtin-poetry.ts"


def main() -> None:
    rows = []
    seen = set()
    for seed, key in enumerate(POETS):
        url = BASE + quote(PATHS[key])
        works = json.loads(urlopen(url).read().decode("utf-8"))
        pool = []
        for work in works:
            if work.get("type") != "诗":
                continue
            title = " ".join((work.get("title") or "").split())
            if not title or len(title) > 24:
                continue
            dynasty = (work.get("dynasty") or "").strip() or "唐"
            for paragraph in work.get("paragraphs", []):
                text = paragraph.strip()
                if COUPLET.match(text) and text not in seen and len(text) <= 18:
                    seen.add(text)
                    pool.append((text, POETS[key], title, dynasty))
        rows.extend(random.Random(20261218 + seed).sample(pool, 1000))

    lines = [
        "/**",
        " * 古诗词摘句数据（自动生成，请勿手改）。",
        " *",
        " * 数据来源：lmshao/chinese-poetry（简体中文版，MIT License）",
        " * https://github.com/lmshao/chinese-poetry —— 上游 chinese-poetry/chinese-poetry",
        " * 筛选：李白 / 杜甫 / 白居易 / 苏轼 / 王维 五家「诗」中的五言、七言两句，",
        " * 固定随机种子各抽 1000 条。",
        " */",
        "export type BuiltinPoetrySeed = readonly [text: string, author: string, title: string, dynasty: string];",
        "",
        "export const BUILTIN_POETRY: readonly BuiltinPoetrySeed[] = [",
    ]
    lines += ["  [%s]," % ", ".join(json.dumps(x, ensure_ascii=False) for x in row) for row in rows]
    lines += ["];", ""]
    OUT.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
