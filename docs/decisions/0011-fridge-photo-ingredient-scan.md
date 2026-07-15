# ADR 0011: Fridge-photo ingredient scan (vision)

## Status

Accepted

## Context

Inventory is built one item at a time: the user types `"500 g Nudeln"` into
`SmartIngredientInput`, the text is parsed (`inventory/parse.ts`) and the name is
fuzzy-matched against the BLS reference table (`searchIngredients` → `pg_trgm`, ADR
0008). For a full fridge that is a lot of typing. This ADR records the decision to let
the user **photograph the fridge** and have a vision model pre-fill the item list, which
the user then confirms or corrects. Typed entry through `SmartIngredientInput` stays the
primary path and is unchanged — scanning is an **additional** entry point, not a
replacement.

Two firsts come with it: this is the **first image sent to the LLM** and the **first file
upload** the app accepts (the file-upload surface flagged in
[`../agent-workflows/deferred-rules.md`](../agent-workflows/deferred-rules.md)). Anthropic
is already an Art. 28 processor for recipe generation (ADR 0006), so no new vendor is
introduced — but a photo of someone's home is more sensitive than recipe text, which
shapes the data-handling decision below.

The hard limitation is **quantity**: a model cannot weigh loose food from a picture. It
can list visible items, read a printed net weight off a package label, and count discrete
units — but "350 g of carrots in the drawer" is not recoverable. The feature is therefore
a *drafting aid that pre-fills names*, not a measuring instrument. (Django analogy: it is a
form rendered with `initial=` populated from an external source — the user still reviews
every field and submits.)

## Decision

**Vision pre-fills; the human confirms — the model never writes to inventory.** The scan
returns *candidate items only*; nothing is persisted until the user reviews the list and
saves. This mirrors the standing AI rule that the model never auto-mutates user data (ADR
0006): there, chat suggests in prose and the edit form writes; here, the photo suggests
names and the confirm screen writes.

**Scanning is additive — typed entry is unchanged.** The photo flow is a *second* way to
populate inventory, not a replacement. `SmartIngredientInput` stays the primary path with
its behavior untouched; the scan only adds an entry point that funnels its candidates into
the same confirm-and-save step. A user who never opens the camera sees no change.

**Reuse the existing ingredient pipeline; add only name candidates.** The vision step's
sole output is a list of food *names* (in the user's locale). Those names flow through the
*same* `parse → searchIngredients (pg_trgm) → SmartIngredientInput` path that typed input
uses today (ADR 0008). No new matching, ranking, or storage logic — the scan simply
front-loads the field the user would otherwise type. `InventoryItem` is unchanged
(free-text `name`, nullable `quantity`/`unit`), so there is **no schema change**.

**Model: Claude Haiku 4.5, provider-agnostic.** `provider.ts` gains a third export
`visionModel` (`AI_VISION_MODEL`, default `claude-haiku-4-5`) alongside `recipeModel` and
`chatModel`. Haiku is the cost/latency-appropriate tier for a single extraction; the
human confirm step absorbs its lower ceiling on cluttered photos. As with every AI
surface, only `provider.ts` names a vendor and the model is env-overridable — swapping to
`claude-sonnet-4-6` (or another provider's vision model) is a one-file/one-env change if
field accuracy warrants it.

**Uploads go to a `+server.ts` endpoint; the image is processed in memory and discarded.**
The photo is sent as `multipart/form-data` to `inventory/scan/+server.ts` (binary input
belongs on an endpoint, not a remote-function `command`), upheld by the same guardrails as
the other AI surfaces (`validate → requireUser() → AI service → owner-scoped write`). The
image is **never written to disk or the database** — it is held only for the duration of
the model call and dropped. This is the privacy-minimizing default for home photos: with
nothing stored, there is nothing to leak, export, or retain. The client downscales to
≤ 1568 px on the long edge and ≤ 1.15 megapixels before upload, preserving the full
frame. Adaptive JPEG compression caps the image at 2 MiB (smaller payload, predictable
token use, less data in flight); adapter-node accepts 3 MiB to leave room for multipart
framing, and the endpoint independently enforces the 2 MiB image cap and MIME allow-list.

**Output is structured and validated.** A Zod `detectedIngredientsSchema`
(`{ items: [{ name, count, confidence }] }`, array-capped) drives `Output.object` and
validates the response, exactly as `schema.ts` does for recipes. Raw model output is never
trusted; a parse failure is an error, not a partial save.

**Quantities are user-owned.** The prompt instructs the model to read a *printed* weight
or count when legible and to give a discrete count only when units are clearly countable —
and to **never** estimate the weight of loose or partially-used food. Anything it cannot
read with confidence comes back with an empty quantity for the user to fill. The confirm
screen is where quantity is set, every time.

**Mock fallback keeps agent mode offline.** With no `ANTHROPIC_API_KEY`, the vision
service returns a small canned item list flagged `mock: true` (the image is accepted and
ignored). `bun run dev`, agent mode, and CI run the whole flow end-to-end with no key and
no network, per the golden rules.

**Prompt is locale-driven and composable.** The vision prompt is a snippet with a
byte-stable system prefix; the "respond in {language}" line comes from
`AI_LANGUAGE_NAME[locale]` (ADR 0007), so detected names land in the locale that matches
the BLS column the autocomplete searches.

## Hard Principles

- Only `src/lib/server/ai/provider.ts` names a vendor; the vision path is provider-neutral
  (`generateText` + `Output.object` + Zod). `visionModel` is env-overridable
  (`AI_VISION_MODEL`).
- The model never writes inventory. The scan returns candidates; the confirm screen is the
  only write path (validated, owner-scoped command).
- Scanning is additive: the typed `SmartIngredientInput` flow is the primary path and is
  unchanged; a user who never scans sees no difference.
- The uploaded image is transient: processed in memory, never persisted.
- Validate model output with the same Zod schema the UI consumes; never persist unvalidated
  output.
- No key → canned items flagged `mock: true`; the full flow runs offline.
- Names are the model's job; quantity is the user's. The model may read a printed
  weight/count but never estimates loose-food weight.
- The vision endpoint uses the standard AI server boundary: `validate → requireUser() → AI
  service → owner-scoped write`; a provider failure maps to a clean `503`.

## Consequences

- **Privacy:** no image is stored anywhere; it exists only for the model call. Anthropic —
  already disclosed as an Art. 28 processor for recipe generation — additionally receives
  the photo for transient ingredient detection; the privacy policy (§9) gains this purpose
  and the "not stored" statement. Anthropic's default API retention applies to the request
  in transit; the app itself retains nothing.
- **Cost is negligible** — on the configured model a fridge photo is roughly half a cent
  (image ≤ ~1.5k input tokens + a short prompt + a small JSON list). It does not move the
  AI cost picture.
- **New env var:** `AI_VISION_MODEL` (optional; default `claude-haiku-4-5`), documented in
  `.env.example` and `.envs/.app.prod.example`.
- **First file-upload surface.** The upload-handling decision (in-memory, size/MIME-guarded,
  discarded) is recorded here; the corresponding entry in
  [`../agent-workflows/deferred-rules.md`](../agent-workflows/deferred-rules.md) is resolved,
  and an upload guardrail can be promoted into `docs/agent-rules/` if a second upload surface
  appears (e.g. recipe images).
- **No schema change** — detected items become ordinary `InventoryItem` rows through the
  existing owner-scoped path.
- **Agent/dev/CI stay offline-capable** via the mock fallback.

## Related

- ADR [`0006-ai-cooking-companion.md`](./0006-ai-cooking-companion.md) — provider-agnostic AI,
  mock fallback, server boundary, "the model never mutates user data".
- ADR [`0008-ingredient-reference-data.md`](./0008-ingredient-reference-data.md) — the BLS
  table + `pg_trgm` autocomplete the detected names resolve against.
- ADR [`0007-localization.md`](./0007-localization.md) — locale-driven prompt language.
- ADR [`0002-server-side-data-access.md`](./0002-server-side-data-access.md) — server boundary
  and owner enforcement.
- Plan: [`../plans/2026-06-14-fridge-photo-ingredient-scan.md`](../plans/2026-06-14-fridge-photo-ingredient-scan.md).
- Rules: [`../agent-rules/ai.md`](../agent-rules/ai.md) (gains a vision sub-section).
