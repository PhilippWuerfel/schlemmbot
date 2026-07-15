# Research: Fridge-photo ingredient scan — feasibility & cost

**Status:** Research complete (2026-06-14). Informed ADR
[`../decisions/0011-fridge-photo-ingredient-scan.md`](../decisions/0011-fridge-photo-ingredient-scan.md)
and plan
[`../plans/2026-06-14-fridge-photo-ingredient-scan.md`](../plans/2026-06-14-fridge-photo-ingredient-scan.md).

## Question

Can the app let a user photograph the fridge and have a third-party AI model pre-fill
ingredients — which the user then confirms/corrects — and is that technically and
cost-wise feasible?

## Verdict

**Yes.** Technically very feasible; cost is negligible (~½ cent per photo on the chosen
model). The one hard limitation is **quantity** — a model cannot weigh loose food from a
picture — but that is handled by the human confirm step. The right framing is a *drafting
aid that pre-fills names*, not a measuring instrument, and it is **additive**: it sits
beside the existing typed entry, never replacing it.

## Why it fits this app well

The vision step's only output is a list of food *names*. Those names flow through the
**same pipeline typed input already uses** — `parse` → `searchIngredients` (pg_trgm BLS
match, ADR [`0008`](../decisions/0008-ingredient-reference-data.md)) →
`SmartIngredientInput` review. The AI service pattern (provider-agnostic, structured
output, mock fallback, ADR [`0006`](../decisions/0006-ai-cooking-companion.md)) is reused
wholesale. `InventoryItem` (free-text `name`, nullable `quantity`/`unit`) already fits, so
there is **no schema change**. The genuinely new work is small: a vision service call, an
upload endpoint, and a review screen.

## Feasibility: what works vs. what doesn't

**Works well (~85–90% on clearly visible items):**

- Identifying unobstructed, front-facing items (bottles, jars, cartons, produce in view).
- Reading **printed labels** (OCR) — including a net weight or count printed on packaging.
  For "500 g Nudeln" the model can often read the "500 g" straight off the bag.
- Listing many items in one shot; tolerant of mediocre lighting.

**Fails or degrades — the reason the human confirm step exists:**

- **Occlusion / stacking / depth** — items behind others, in drawers, in door bins.
  Anything not visible is not found. (The most-cited failure mode in the literature.)
- **Opaque / closed packaging** — an unlabeled container or foil block is a guess.
- **Look-alikes** — whole milk vs. buttermilk, herb vs. herb, cheese types.
- **Quantity of loose / partial items** — best case a discrete count of visible units
  ("3 yogurts"); reliable grams are not recoverable. Quantity stays user-entered.

The consistent recommendation across the sources below is exactly the chosen design: let
the user confirm/correct names and quantities.

## Cost

Claude bills images as visual tokens — `⌈width/28⌉ × ⌈height/28⌉` (28×28-px patches),
**capped at 1,568 tokens** for Haiku 4.5 / Sonnet 4.6 and 4,784 (high-res) for Opus 4.8. A
fridge photo downscaled to ≤ 1,568 px long edge is therefore ~1,300–1,560 image tokens on
Haiku/Sonnet. Adding ~500 prompt tokens and ~600 output tokens (the JSON item list):

| Model (input / output per 1M) | Per photo | Per 1,000 photos |
|---|---|---|
| **Haiku 4.5** ($1 / $5) — chosen | **~$0.005** | ~$5 |
| Sonnet 4.6 ($3 / $15) | ~$0.015 | ~$15 |
| Opus 4.8 ($5 / $25, high-res) | ~$0.033 | ~$33 |

At ~8 scans/user/month on Haiku that is ~$0.04 per user per month — immaterial next to
recipe generation. Notes:

- **Batch API** (–50%) does not apply — it is async (up to 1–24 h); this is interactive.
- **Prompt caching** gives little here — the image (the bulk of the tokens) changes every
  request and the static prompt is below the cache minimum.
- Across providers the cheapest vision tiers all land in the same sub-cent-to-~cent band,
  so **cost is not the deciding factor** — integration and privacy continuity are (the app
  is already on Anthropic via the Vercel AI SDK, which keeps the provider swappable).

## Privacy / GDPR

A photo of someone's home is more sensitive than recipe text, even though the processor
(Anthropic) is already disclosed for recipe generation. The chosen posture:

- **Process-and-discard:** stream the image to the model, get the list, **never persist
  the photo** — no disk, no DB, no bucket. Nothing stored is nothing to leak.
- **Downscale client-side** before upload (smaller payload, fewer tokens, less data in
  flight).
- **Explicit consent** on first use + one paragraph added to the existing privacy page
  (§9 processors, where Anthropic is already listed).

## Pros / cons

**Pros** — big UX win over typing 15 items; ~90% of the pipeline already exists; trivial
cost; no new vendor; label-OCR yields free quantities for packaged staples.

**Cons / risks** — misses hidden/occluded items (mitigated: typed entry remains, plus a
second photo); no reliable weights for loose food (mitigated: user enters quantity, as
today); new upload surface needs size/MIME guards + rate-limiting; accuracy is "good," not
perfect — manage expectations in copy.

## Decision outcome

Build it as an **additional** entry point on the inventory page (typed `SmartIngredientInput`
stays the primary, unchanged path), powered by **Claude Haiku 4.5** (env-swappable),
**process-and-discard**, single-photo MVP. Full decisions in ADR 0011; phased build in the
plan (linked above).

## Sources

- [Anthropic — Vision (image→token formula, resolution limits)](https://platform.claude.com/docs/en/build-with-claude/vision.md)
  and [Anthropic pricing](https://platform.claude.com/docs/en/pricing.md).
- [Google Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) ·
  [OpenAI API pricing](https://openai.com/api/pricing/) — competitor cost band (same
  sub-cent range; verify before relying).
- Accuracy & failure modes:
  [Dietary assessment with multimodal GPT-4V (arXiv 2312.08592)](https://arxiv.org/pdf/2312.08592),
  [Smart fridge with AI food computing (arXiv 2509.07400)](https://arxiv.org/pdf/2509.07400),
  [GPT-4V fridge inventory writeup (Hackster)](https://www.hackster.io/news/this-raspberry-pi-powered-smart-fridge-keeps-an-eye-on-ingredients-with-openai-s-gpt-4-with-vision-acc820f03af1).
