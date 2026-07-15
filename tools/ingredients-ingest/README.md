# ingredients-ingest

Non-runtime ETL that produces the committed bilingual ingredient seed the app loads.
Combines the **Bundeslebensmittelschlüssel (BLS) 4.0** (~3,000 base ingredients)
with **manually curated custom entries** (everyday terms the BLS doesn't cover
under common names). The application never runs this tool — it only reads the
committed `out/ingredients.json`.

## Structure

```
tools/ingredients-ingest/
  in/
    BLS_4_0_Daten_2025_DE.xlsx          # gitignored — BLS source data
    missing_ingredients_custom.txt       # tracked — free-text notes for custom entries
    ingredients-custom-raw.json          # gitignored — raw LLM output (intermediate)
  out/
    ingredients-bls.json                 # tracked — BLS-only entries (from ingest.py)
    ingredients-custom.json              # tracked — custom entries (from custom_ingest.py)
    ingredients.json                     # tracked — merged final output (app seeds from this)
  ingest.py                              # BLS ETL + merge
  custom_ingest.py                       # raw → validated custom entries
  custom-prompt.md                       # LLM prompt for generating custom entries
```

## BLS pipeline

`ingest.py` reads the BLS xlsx (7,140 foods × 418 columns; col A = BLS Code,
B = German name, C = English name) and applies a deterministic rule filter:

- **drops dish-like** entries (`… mit …`, `… with …`),
- **drops cooked-marked** entries (`, gebraten` / `, gekocht` / …),

leaving a ~3,000-item base pool. Each item gets an `isRaw` flag (the raw-first
ranking signal: explicitly `, roh`/`raw`, or no preparation qualifier) and
`blsGroup` (the code's leading letter = food group). Output is deduped by
`blsCode` and sorted by German name:

```json
[{ "blsCode": "G561100", "nameDe": "Tomate roh", "nameEn": "Tomato raw", "isRaw": true, "blsGroup": "G" }]
```

### Run

The BLS source files live **outside** the repo (only the derived JSON is committed).
Pass the xlsx path as the single argument. [`uv`](https://docs.astral.sh/uv/) handles
the pinned Python env (no manual venv):

```sh
uv run ingest.py in/BLS_4_0_Daten_2025_DE.xlsx
```

This writes `out/ingredients-bls.json` (BLS only) and `out/ingredients.json`
(merged with custom entries, if `out/ingredients-custom.json` exists).

## Custom pipeline

The BLS uses scientific terms (e.g. "Teigwaren" instead of "Nudeln"). Custom
entries bridge the gap between everyday language and BLS terminology.

### Code namespace

Custom entries use the `CUSTOM-NNNNNN` code namespace (6 digits, starting from
`CUSTOM-000001`). This avoids collision with BLS codes (single letter + 6 digits).
`blsGroup` is always `"CUSTOM"`, `isRaw` is always `false`.

### Workflow

1. **Add notes** to `in/missing_ingredients_custom.txt` — free-text with context:
   ```
   Nudeln (alle Sorten, Teigwaren)
   Spaghetti (auch Makkaroni)
   Pasta
   ```

2. **Generate raw entries** — copy the prompt from `custom-prompt.md` into any LLM,
   paste the notes, save the JSON output to `in/ingredients-custom-raw.json`.

3. **Validate** — run the deterministic guard script:
   ```sh
   uv run custom_ingest.py
   ```
   This checks:
   - every `blsCode` matches `CUSTOM-\d{6}`
   - no duplicate codes within the custom set (the code is the seed's upsert key)
   - no duplicate names within the custom set
   - no name already present in BLS (exact, casefold — a redundant entry)
   
   On success, writes `out/ingredients-custom.json`.

4. **Merge** — re-run the BLS ingest to produce the final merged file:
   ```sh
   uv run ingest.py in/BLS_4_0_Daten_2025_DE.xlsx
   ```
   This revalidates custom names against the refreshed BLS pool, then merges
   `out/ingredients-custom.json` into `out/ingredients.json`. A collision fails
   rather than producing a seed with redundant entries.

5. **Seed** — load into the database:
   ```sh
   bun run db:seed:ingredients
   ```

### Adding new custom entries

Edit `in/missing_ingredients_custom.txt`, re-run steps 2–5. The next `blsCode`
should continue from the highest existing code in `out/ingredients-custom.json`.

## Attribution (CC BY 4.0)

Contains data from the **Bundeslebensmittelschlüssel 4.0**,
© Max Rubner-Institut, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The Max Rubner-Institut waived all BLS 4.0 license fees in 2025; redistribution of
derived data is permitted **with attribution**. This credit is also surfaced in-app.
