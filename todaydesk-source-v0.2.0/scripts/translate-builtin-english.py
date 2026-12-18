#!/usr/bin/env python3
"""Give src/lib/builtin-english.ts a Chinese translation column.

Usage: python scripts/translate-builtin-english.py

Uses the public Google Translate endpoint in small newline-joined batches.
Only rows with two fields are translated, so running it again is a no-op.
Translations are supplementary and machine-generated; review before reuse.
"""

import json
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "src" / "lib" / "builtin-english.ts"
API = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q="
BATCH_SIZE = 20
WORKERS = 4


def translate_batch(texts: list[str]) -> list[str]:
    url = API + urllib.parse.quote("\n".join(texts))
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                data = json.loads(response.read().decode("utf-8"))
            text = "".join(segment[0] for segment in data[0] if segment and segment[0])
            lines = [re.sub(r"\s+", " ", line).strip() for line in text.split("\n")]
            if len(lines) != len(texts) or not all(lines):
                raise ValueError(f"line count mismatch: {len(lines)} != {len(texts)}")
            return lines
        except Exception as error:  # noqa: BLE001 - the endpoint occasionally drops connections
            if attempt == 5:
                raise
            print(f"retry {attempt + 1}: {error}", flush=True)
            time.sleep(2**attempt)
    raise AssertionError("unreachable")


def main() -> None:
    source = OUT.read_text(encoding="utf-8")
    lines = source.splitlines()
    rows: list[list[str]] = []
    line_numbers: list[int] = []
    for index, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("[") and stripped.endswith("],"):
            fields = json.loads(stripped[:-1])
            if isinstance(fields, list) and len(fields) in (2, 3):
                rows.append(fields)
                line_numbers.append(index)

    pending = [
        i
        for i, row in enumerate(rows)
        if len(row) == 2
        or not str(row[2]).strip()
        or not re.search(r"[\u4e00-\u9fff]", str(row[2]))
    ]
    print(f"{len(rows)} rows, {len(pending)} missing translations", flush=True)
    if not pending:
        return

    translated: dict[int, str] = {}
    batches = [pending[start : start + BATCH_SIZE] for start in range(0, len(pending), BATCH_SIZE)]
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = {pool.submit(translate_batch, [rows[i][0] for i in batch]): batch for batch in batches}
        done = 0
        for future in as_completed(futures):
            batch = futures[future]
            for i, translation in zip(batch, future.result()):
                translated[i] = translation
            done += len(batch)
            if done % 500 == 0 or done == len(pending):
                print(f"translated {done}/{len(pending)}", flush=True)

    retry = [i for i, text in translated.items() if not re.search(r"[\u4e00-\u9fff]", text)]
    if retry:
        print(f"retrying {len(retry)} rows the service echoed back in English", flush=True)
        for i in retry:
            translated[i] = translate_batch([rows[i][0]])[0]

    for i, translation in translated.items():
        if len(rows[i]) == 2:
            rows[i].append(translation)
        else:
            rows[i][2] = translation
    for i, index in enumerate(line_numbers):
        lines[index] = "  " + json.dumps(rows[i], ensure_ascii=False) + ","
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {len(translated)} translations to {OUT}")


if __name__ == "__main__":
    main()
