#!/usr/bin/env python3
"""Bundeslebensmittelschlüssel (BLS) 4.0 → bilingual ingredient seed JSON.

NON-RUNTIME ETL. Run once (or whenever a new BLS release lands). The app never
imports this; it only reads the committed JSON this produces.

Input  : BLS_4_0_Daten_2025_DE.xlsx (7,140 foods x 418 columns).
           col A = BLS Code, col B = German name, col C = English name.
Output : out/ingredients.json — [{ blsCode, nameDe, nameEn, isRaw, blsGroup }],
           rule-filtered to a ~3k base pool, deduped by blsCode, sorted by nameDe.

Rule filter (deterministic, reproducible):
  - drop dish-like entries (" mit ", " with ", or a "/" — composite/served-with foods)
  - drop cooked-marked entries (", gebraten" / ", gekocht" / ... preparation verbs)
The survivors are simple base ingredients suitable for an autocomplete pool.

isRaw is the raw-first ranking signal: True when the name is explicitly raw
(", roh" / "raw") OR carries no preparation qualifier at all; False when a
non-cooked prep qualifier remains (dried, frozen, pickled, ...).

  BLS 4.0 data: (c) Max Rubner-Institut, CC BY 4.0.

Usage:
  uv run --with openpyxl python ingest.py /path/to/BLS_4_0_Daten_2025_DE.xlsx
  # or, from this directory with the pinned env:
  uv run ingest.py /path/to/BLS_4_0_Daten_2025_DE.xlsx
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import openpyxl

# Composite / served-with markers → not a single base ingredient. NB: we do NOT
# treat "/" as dish-like — BLS uses it to list regional synonyms of one base food
# ("Rote Rübe/Rote Bete, roh"), so dropping on "/" loses real staples.
DISH_DE = re.compile(r"\bmit\b", re.IGNORECASE)
DISH_EN = re.compile(r"\bwith\b", re.IGNORECASE)

# Cooked-preparation participles. Matched as whole words ANYWHERE (not only after
# a comma), so both "…, gekocht" and "Rote-Bete-Gemüse gedünstet" are dropped.
COOKED = re.compile(
    r"\b("
    r"gebraten|gekocht|gebacken|gedünstet|gegart|gegrillt|frittiert|"
    r"gedämpft|geräuchert|blanchiert|paniert|geschmort"
    r")\b",
    re.IGNORECASE,
)

# Non-cooked preparation / preservation markers. Kept in the pool, but mark the
# item not-raw. "Konserve" (canned) appears as a trailing ", Konserve" token.
OTHER_PREP = re.compile(
    r",\s*("
    r"getrocknet|gefriergetrocknet|tiefgefroren|gefroren|eingelegt|"
    r"konserviert|konserve|gesalzen|gezuckert|geröstet|kandiert"
    r")",
    re.IGNORECASE,
)

RAW_DE = re.compile(r",\s*roh\b", re.IGNORECASE)
RAW_EN = re.compile(r"\braw\b", re.IGNORECASE)


def is_dish_like(name_de: str, name_en: str) -> bool:
    return bool(DISH_DE.search(name_de) or DISH_EN.search(name_en))


def is_cooked(name_de: str) -> bool:
    return bool(COOKED.search(name_de))


def derive_is_raw(name_de: str, name_en: str) -> bool:
    if RAW_DE.search(name_de) or RAW_EN.search(name_en):
        return True
    # Survivors are already not cooked; only a residual non-cooked prep marker
    # (dried/frozen/pickled/...) keeps an item from counting as raw.
    return not OTHER_PREP.search(name_de)


def bls_group(code: str) -> str | None:
    code = (code or "").strip()
    return code[0] if code and code[0].isalpha() else None


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        print("error: expected exactly one argument (path to the BLS xlsx)", file=sys.stderr)
        return 2

    xlsx_path = Path(sys.argv[1])
    if not xlsx_path.is_file():
        print(f"error: no such file: {xlsx_path}", file=sys.stderr)
        return 2

    wb = openpyxl.load_workbook(xlsx_path, read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]

    seen: set[str] = set()
    items: list[dict] = []
    total = dropped_dish = dropped_cooked = 0

    rows = ws.iter_rows(min_row=2, values_only=True)  # row 1 is the header
    for row in rows:
        code = (str(row[0]).strip() if row[0] is not None else "")
        name_de = (str(row[1]).strip() if row[1] is not None else "")
        name_en = (str(row[2]).strip() if row[2] is not None else "")
        if not code or not name_de:
            continue
        total += 1

        if is_dish_like(name_de, name_en):
            dropped_dish += 1
            continue
        if is_cooked(name_de):
            dropped_cooked += 1
            continue
        if code in seen:
            continue
        seen.add(code)

        items.append(
            {
                "blsCode": code,
                "nameDe": name_de,
                "nameEn": name_en,
                "isRaw": derive_is_raw(name_de, name_en),
                "blsGroup": bls_group(code),
            }
        )

    wb.close()
    items.sort(key=lambda it: it["nameDe"].casefold())

    out_dir = Path(__file__).resolve().parent / "out"
    out_dir.mkdir(exist_ok=True)
    out_path = out_dir / "ingredients.json"
    out_path.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"read       {total} data rows")
    print(f"dropped    {dropped_dish} dish-like, {dropped_cooked} cooked-marked")
    print(f"kept       {len(items)} ingredients ({sum(i['isRaw'] for i in items)} raw)")
    print(f"wrote      {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
