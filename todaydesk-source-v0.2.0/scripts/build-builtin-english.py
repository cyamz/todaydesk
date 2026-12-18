#!/usr/bin/env python3
"""Regenerate src/lib/builtin-english.ts from Good-Quotes-Authors (MIT).

Usage: python scripts/build-builtin-english.py
Requires: pyarrow
After regenerating, run scripts/translate-builtin-english.py to fill translations
(existing translations are kept when the quote text is unchanged).
"""

import json
import random
import re
import tempfile
import unicodedata
from pathlib import Path
from urllib.request import urlretrieve

import pyarrow.parquet as pq

BASE = "https://huggingface.co/datasets/c2p-cmd/Good-Quotes-Authors/resolve/main/"
SOURCES = (
    ("train", BASE + "train/train-00000-of-00001.parquet", "text"),
    ("test", BASE + "test/train-00000-of-00001.parquet", "content"),
)
CACHE = Path(tempfile.gettempdir()) / "todaydesk-good-quotes-authors"
OUT = Path(__file__).resolve().parent.parent / "src" / "lib" / "builtin-english.ts"
SEED = 20261218
COUNT = 5000


def normalize(text: str) -> str:
    return " ".join(text.split()).strip()


def dedupe_key(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", unicodedata.normalize("NFKC", text).casefold())


def main() -> None:
    rows: list[tuple[str, str]] = []
    seen: set[str] = set()
    for name, url, quote_field in SOURCES:
        cached = CACHE / f"{name}.parquet"
        if not cached.exists():
            CACHE.mkdir(parents=True, exist_ok=True)
            urlretrieve(url, cached)
        for record in pq.read_table(cached, columns=[quote_field, "author"]).to_pylist():
            text = normalize(record[quote_field] or "")
            author = normalize(record["author"] or "")
            if not 30 <= len(text) <= 120 or not author or len(author) > 80:
                continue
            if not re.search(r"[.!?…][”“\"'’]?$", text) or not re.search(r"[A-Za-z]", text):
                continue
            key = dedupe_key(text)
            if not key or key in seen:
                continue
            seen.add(key)
            rows.append((text, author))

    if len(rows) < COUNT:
        raise SystemExit(f"only {len(rows)} candidates, expected at least {COUNT}")
    rows.sort(key=lambda row: (row[0].casefold(), row[1].casefold()))
    selected = random.Random(SEED).sample(rows, COUNT)

    lines = [
        "/**",
        " * 英文摘句数据（自动生成，请勿手改）。",
        " *",
        " * 数据来源：c2p-cmd/Good-Quotes-Authors（MIT License）",
        " * https://huggingface.co/datasets/c2p-cmd/Good-Quotes-Authors",
        " * 筛选：train / test 两个配置中 30–120 字符、有署名、以句末标点结束的英文名言，",
        " * 去重后以固定随机种子抽 5000 条。",
        " * 第三列为中文译文，由 scripts/translate-builtin-english.py 生成（机器翻译，仅供参考）。",
        " */",
        "export type BuiltinEnglishSeed = readonly [text: string, author: string, translation: string];",
        "",
        "export const BUILTIN_ENGLISH: readonly BuiltinEnglishSeed[] = [",
    ]
    translations = {}
    if OUT.exists():
        for line in OUT.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if stripped.startswith("[") and stripped.endswith("],"):
                try:
                    fields = json.loads(stripped[:-1])
                except json.JSONDecodeError:
                    continue
                if isinstance(fields, list) and len(fields) == 3:
                    translations[fields[0]] = fields[2]
    lines += [
        "  [%s]," % ", ".join(json.dumps(x, ensure_ascii=False) for x in (*row, translations.get(row[0], "")))
        for row in selected
    ]
    lines += ["];", ""]
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {len(selected)} quotes from {len(rows)} candidates to {OUT}")


if __name__ == "__main__":
    main()
