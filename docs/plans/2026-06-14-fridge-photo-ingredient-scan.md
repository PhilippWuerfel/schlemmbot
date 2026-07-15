# Plan: Fridge-photo ingredient scan

## Context

Inventory is added one item at a time through `SmartIngredientInput` (type `"500 g
Nudeln"` → parse → BLS autocomplete → save). This plan adds a faster on-ramp: the user
photographs the fridge, a vision model pre-fills a list of item names, and the user
confirms/corrects each before saving. Decisions are recorded in ADR
[`../decisions/0011-fridge-photo-ingredient-scan.md`](../decisions/0011-fridge-photo-ingredient-scan.md).

The design deliberately reuses what already exists: the vision step produces only
*names*, which flow through the same `parse → searchIngredients (pg_trgm) →
SmartIngredientInput` path as typed input (ADR 0008). The genuinely new pieces are a vision
service call, an upload endpoint, and a review screen. `InventoryItem` is unchanged, so
there is no migration.

The model cannot weigh loose food, so **quantity stays user-entered** — the same as today.
The photo only saves typing the names.

### Locked decisions (owner)

- **Additive, not a replacement.** The typed `SmartIngredientInput` flow stays the primary
  path and is unchanged; the scan is a *second* entry point that funnels into the same
  confirm-and-save step.
- **Model: Claude Haiku 4.5** via a new `visionModel` (`AI_VISION_MODEL`), env-swappable to
  Sonnet 4.6 if real-world accuracy warrants it. Only `provider.ts` names a vendor.
- **Process-and-discard:** the uploaded image is held only for the model call and never
  persisted (no disk, no DB, no storage bucket).
- **Vision pre-fills names; the user confirms.** The model never writes to inventory.
- **MVP is a single photo.** Multi-photo capture is a later enhancement (Phase 4 / out of
  scope).

Worked end-to-end with the mock fallback first (no key, agent mode), then with a real key.

---

## Phase 1 — vision service (mock-first) + ADR

- **ADR** `docs/decisions/0011-fridge-photo-ingredient-scan.md` (this change).
- `src/lib/server/ai/provider.ts`: add
  `export const visionModel = anthropic(env.AI_VISION_MODEL || 'claude-haiku-4-5');`
  (still the only file naming a vendor).
- `src/lib/server/ai/schema.ts`: add `detectedIngredientsSchema` —
  `{ items: z.array(z.object({ name: z.string().min(1), count: z.number().int().positive().nullable(), confidence: z.enum(['high','medium','low']) })).max(40) }`.
- `src/lib/server/ai/prompt.ts`: add a composable vision snippet with a byte-stable system
  prefix and the locale line from `AI_LANGUAGE_NAME[locale]`. Instructions: list only
  clearly visible food; do not guess hidden/stacked/occluded items; read a *printed* net
  weight or count when legible; never estimate weights of loose food; emit a count only for
  clearly countable discrete units, else `null`; name items in the user's locale.
- `src/lib/server/ai/vision.ts` (new): `extractIngredients(image: Uint8Array, locale)` —
  mirrors `client.ts` but **non-streaming** `generateText` + `Output.object(detectedIngredientsSchema)`,
  with the image as a user-message image part. No key → return canned items
  (`{ items, mock: true }`); a parse/provider failure throws (mapped to `503` at the endpoint).
- `src/lib/server/ai/mock.ts`: add canned detected items (e.g. Vollmilch, Eier, Nudeln,
  Karotten, Joghurt) for agent/offline mode.
- `.env.example` + `.envs/.app.prod.example`: document `AI_VISION_MODEL` (optional).
- Tests (`src/lib/server/ai/*.test.ts`): schema accepts/rejects sample payloads; mock path
  returns flagged items with no key; locale threads into the prompt.

**Manual test:** unit tests green (`bun test src/lib/server/ai`). With a key in a REPL,
`extractIngredients(<jpeg bytes>, 'de')` returns a plausible German item list; the same call
with no key returns the mock list flagged `mock: true`.

---

## Phase 2 — upload endpoint + batch add command

- `src/routes/(app)/inventory/scan/+server.ts` (POST, new): read `request.formData()` →
  `requireUser()` → guard size (≤ 8 MB) and MIME (`image/jpeg|png|webp`) → `extractIngredients`
  → return `{ items, mock }` as JSON. The image bytes are never written anywhere; a provider
  failure → `503`. Guardrails mirror `cook/generate/+server.ts`.
- `src/lib/schemas/inventory.ts`: add `inventoryItemsInput = z.object({ items:
  z.array(inventoryItemInput).min(1).max(40) })`.
- `src/lib/remote-functions/inventory.remote.ts`: add `addInventoryItems` command →
  `inventory.createManyForUser(userId, items)` (owner-scoped, one transaction). The review
  screen uses this for "Add all"; the existing `addInventoryItem` stays for single adds.
- `src/lib/server/models/inventory.ts`: add `createManyForUser`.
- Tests: endpoint — 401 unauthenticated, 415/400 on wrong MIME / oversized, 200 + item list
  on the mock happy path; `addInventoryItems` — unauthenticated rejected, items written only
  for the owner, array cap enforced.

**Manual test (agent mode, no key):** `curl -F image=@fridge.jpg /inventory/scan` (as the
seeded user) returns the mock list; unauthenticated returns 401; a `.txt` upload is rejected.
With a key, the same call against a real fridge photo returns detected items.

---

## Phase 3 — capture + review UI

- `src/routes/(app)/inventory/+page.svelte`: add a **"Scan fridge"** button *alongside* the
  existing `SmartIngredientInput` (left unchanged) using
  `<input type="file" accept="image/*" capture="environment">` (rear camera on mobile, file
  picker on desktop).
- Client helper (`src/lib/inventory/`): downscale the selected image to ≤ 1568 px long edge
  via a `<canvas>` before upload (privacy + tokens + payload); POST to `/inventory/scan`; show
  a loading state.
- Review screen (component in `src/lib/inventory/`): render each detected item as a
  `SmartIngredientInput` row pre-filled with the name (auto-resolved against BLS via the
  existing autocomplete), an **empty** quantity, a confidence badge, and a remove control.
  The user edits/removes/adds quantity, then **"Add all"** → `addInventoryItems`. A `mock:
  true` response shows a "Demo scan" badge (consistent with the recipe "Demo" badge).
- i18n (`src/lib/i18n/messages.ts`, en + de): only UI chrome —
  `inventory_scan_button`, `inventory_scan_review_title`, `inventory_scan_add_all`,
  `inventory_scan_confidence_low`, `inventory_scan_empty`, `inventory_scan_error`,
  `inventory_scan_demo_badge`. (Guidance/long-form copy stays out of `messages.ts`.)
- Tests: review component renders rows from a detected list and submits them; low-confidence
  rows are flagged.

**Manual test (playwright-cli skill, console/mock):** on `/inventory`, "Scan fridge" → pick
an image → review list appears with names pre-filled and quantities empty → set a couple of
quantities, remove one, "Add all" → the items appear in the inventory list. Verify on a
mobile viewport that the button opens the camera.

---

## Phase 4 — polish + docs

- Order/flag the review list by confidence; show a quiet "couldn't read some items clearly —
  add them by hand" hint.
- Rate-limit the scan endpoint per user (reuse `src/lib/server/throttle.ts`) — image calls are
  the most expensive path and the endpoint is authenticated but unmetered otherwise.
- Privacy: add the image-processing purpose + "not stored" statement to `privacy.ts` (de/en),
  §9 processors (Anthropic already listed).
- Resolve the file-upload row in `docs/agent-workflows/deferred-rules.md`; if a second upload
  surface is ever added, promote an upload guardrail into `docs/agent-rules/`.
- `docs/agent-rules/ai.md`: add a short vision sub-section (third model; image is transient;
  names-only, user owns quantity).
- `docs/learning/` : capture the build's non-obvious points (image→token sizing, AI-SDK image
  parts, canvas downscale) in a feature learning doc, per the repo's learning-doc pattern.

**Manual test:** repeated scans hit the throttle; `bun run docs:check` passes after the doc
edits; privacy page shows the new wording in both locales.

---

## Out of scope (documented options)

- **Storing the photo** — explicitly rejected (process-and-discard). Revisit only if a
  re-analysis or audit feature is ever needed, and only with a retention policy + disclosure.
- **Weight estimation for loose food** — not feasible from a photo; quantity stays user-entered.
- **Barcode/label OCR as a structured field, multi-photo stitching, real-time video scan** —
  later enhancements; MVP is one still photo. (The model already opportunistically reads a
  legible printed weight; this is about a dedicated pipeline.)
- **Server-side image processing (`sharp`)** — not needed for MVP (the model resizes; the
  client downscales). Add only if server-side normalization becomes necessary.
- **Recipe-image uploads** — a separate feature that would reuse this upload pattern under its
  own ADR.
- **Per-user AI cost cap / usage log** — tracked in ADR 0006's open change points; scanning is
  cheap and does not change that calculus.

## Verification (end-to-end)

1. `bun run check` — types + i18n completeness.
2. `bun test src/lib/server/ai src/lib/remote-functions src/routes` — vision service, batch
   command, and endpoint tests green (incl. unauthenticated + wrong-type).
3. Browser self-verify per phase (playwright-cli, mock transport): the manual tests above,
   on desktop and a mobile viewport.
4. `bun run docs:check` after the ADR/privacy/rules edits.
