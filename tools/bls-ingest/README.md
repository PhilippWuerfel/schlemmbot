# bls-ingest

Non-runtime ETL that turns the **Bundeslebensmittelschlüssel (BLS) 4.0** spreadsheet
into the committed bilingual ingredient seed the app loads. Run it once, or whenever
a new BLS release lands. The application never runs this tool — it only reads the
committed `out/ingredients.json` it produces.

## What it does

`ingest.py` reads the BLS xlsx (7,140 foods × 418 columns; col A = BLS Code,
B = German name, C = English name) and applies a deterministic rule filter:

- **drops dish-like** entries (`… mit …`, `… with …`, or containing `/`),
- **drops cooked-marked** entries (`, gebraten` / `, gekocht` / …),

leaving a ~3,000-item base pool of simple ingredients. Each item gets an `isRaw`
flag (the raw-first ranking signal: explicitly `, roh`/`raw`, or no preparation
qualifier) and `blsGroup` (the code's leading letter = food group). Output is
deduped by `blsCode` and sorted by German name:

```json
[{ "blsCode": "G561100", "nameDe": "Tomate roh", "nameEn": "Tomato raw", "isRaw": true, "blsGroup": "G" }]
```

## Run

The BLS source files live **outside** the repo (only the derived JSON is committed).
Pass the xlsx path as the single argument. [`uv`](https://docs.astral.sh/uv/) handles
the pinned Python env (no manual venv):

```sh
# from this directory, using the pinned pyproject.toml
uv run ingest.py /path/to/BLS_4_0_Daten_2025_DE.xlsx

# or ad hoc, anywhere
uv run --with openpyxl python ingest.py /path/to/BLS_4_0_Daten_2025_DE.xlsx
```

This writes `out/ingredients.json` (committed). The app then seeds it with
`bun run db:seed:ingredients`.

## Attribution (CC BY 4.0)

Contains data from the **Bundeslebensmittelschlüssel 4.0**,
© Max Rubner-Institut, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The Max Rubner-Institut waived all BLS 4.0 license fees in 2025; redistribution of
derived data is permitted **with attribution**. This credit is also surfaced in-app.
