#!/usr/bin/env python3
"""Custom ingredient entries — validate raw LLM output → deterministic seed JSON.

NON-RUNTIME. Takes the raw (untracked) LLM output from in/ingredients-custom-raw.json,
applies deterministic guards, and writes the tracked out/ingredients-custom.json.

Input  : in/ingredients-custom-raw.json (gitignored, produced by an LLM from custom-prompt.md).
Output : out/ingredients-custom.json (tracked, deterministic).

Guards (fail-fast on violation):
  - every blsCode must match /^CUSTOM-\\d{6}$/
  - no duplicate blsCode within the custom set
  - no blsCode collision with existing BLS entries (out/ingredients-bls.json)

Fields set deterministically (overriding any LLM output):
  - blsGroup = "CUSTOM"
  - isRaw = false

Usage:
  uv run custom_ingest.py
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

CUSTOM_CODE = re.compile(r"^CUSTOM-\d{6}$")

HERE = Path(__file__).resolve().parent
RAW_PATH = HERE / "in" / "ingredients-custom-raw.json"
BLS_PATH = HERE / "out" / "ingredients-bls.json"
OUT_PATH = HERE / "out" / "ingredients-custom.json"


def main() -> int:
    if not RAW_PATH.is_file():
        print(f"error: raw input not found: {RAW_PATH}", file=sys.stderr)
        print("       run the LLM prompt first (see custom-prompt.md)", file=sys.stderr)
        return 2

    raw: list[dict] = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        print("error: raw input must be a JSON array", file=sys.stderr)
        return 1

    bls_codes: set[str] = set()
    if BLS_PATH.is_file():
        bls_items = json.loads(BLS_PATH.read_text(encoding="utf-8"))
        bls_codes = {it["blsCode"] for it in bls_items}

    seen: set[str] = set()
    items: list[dict] = []

    for i, entry in enumerate(raw):
        code = entry.get("blsCode", "")
        name_de = entry.get("nameDe", "")
        name_en = entry.get("nameEn", "")

        if not CUSTOM_CODE.match(code):
            print(
                f"error: entry {i} has invalid blsCode '{code}' "
                f"(expected CUSTOM-NNNNNN, 6 digits)",
                file=sys.stderr,
            )
            return 1

        if code in seen:
            print(f"error: duplicate blsCode '{code}' in custom entries", file=sys.stderr)
            return 1

        if code in bls_codes:
            print(
                f"error: blsCode '{code}' collides with an existing BLS entry",
                file=sys.stderr,
            )
            return 1

        if not name_de or not name_en:
            print(
                f"error: entry {i} ({code}) missing nameDe or nameEn",
                file=sys.stderr,
            )
            return 1

        seen.add(code)
        items.append(
            {
                "blsCode": code,
                "nameDe": name_de,
                "nameEn": name_en,
                "isRaw": False,
                "blsGroup": "CUSTOM",
            }
        )

    items.sort(key=lambda it: it["nameDe"].casefold())

    OUT_PATH.parent.mkdir(exist_ok=True)
    OUT_PATH.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"validated  {len(items)} custom entries")
    print(f"wrote      {OUT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
