# Learning notes — Fridge-photo ingredient scan (vision)

Companion to [`../plans/2026-06-14-fridge-photo-ingredient-scan.md`](../plans/2026-06-14-fridge-photo-ingredient-scan.md)
and ADR [`../decisions/0011-fridge-photo-ingredient-scan.md`](../decisions/0011-fridge-photo-ingredient-scan.md).
Teaching content lives here (not in code comments). Each section: **why** the design is what it is,
the Django→SvelteKit analogy, and open questions worth discussing.

---

## What was built (file map)

The feature is one new flow — *photograph fridge → confirm names → save* — layered onto the
existing inventory pipeline. No database migration (detected items become ordinary
`InventoryItem` rows). The pieces, by phase:

| Layer | File | Role |
|-------|------|------|
| Model surface | `src/lib/server/ai/provider.ts` | `visionModel` (`AI_VISION_MODEL`, default `claude-haiku-4-5`) — the only vendor-naming line |
| Output contract | `src/lib/server/ai/schema.ts` | `detectedIngredientsSchema` (`{ name, count, confidence }`, capped at 40) — drives *and* validates output |
| Prompt | `src/lib/server/ai/prompt.ts` | `buildVisionSystem()` (byte-stable) + `buildVisionUser(locale)` (the locale line) |
| Vision service | `src/lib/server/ai/vision.ts` | `extractIngredients(image, locale, mediaType)` — non-streaming `generateText` + `Output.object`; mock fallback |
| Offline mock | `src/lib/server/ai/mock.ts` | `mockDetectedIngredients()` — canned list flagged `mock: true` |
| Upload endpoint | `src/routes/(app)/inventory/scan/+server.ts` | multipart upload; `requireUser` → size/MIME/cooldown guards → service → JSON; image discarded |
| Batch save | `schemas/inventory.ts`, `models/inventory.ts`, `inventory.remote.ts` | `inventoryItemsInput`, `createManyForUser` (one transaction), `addInventoryItems` command |
| Client upload | `src/lib/inventory/scan.ts` | `<canvas>` downscale ≤ 1568 px + POST; plus pure review logic (`buildReviewRows`, `parseQuantity`, `toInventoryItems`) |
| Review UI | `ScanReview.svelte`, `ScanReviewRow.svelte` | rows pre-filled with name (BLS autocomplete) + quantity + confidence badge + remove; "Add all" |
| Entry point | `inventory/+page.svelte` | "Scan fridge" button alongside the unchanged typed input |
| Copy / legal / docs | `i18n/messages.ts`, `legal/privacy.ts` §7, `agent-rules/ai.md`, `deferred-rules.md` | UI chrome (en+de), the "not stored" disclosure, the vision rule, the resolved upload row |

**Tests.** Pure unit tests (no key, no DB): `vision.test.ts` (schema + mock + locale),
`scan.test.ts` (review logic), plus endpoint guard tests (`401/415/413/400`) and the
`addInventoryItems` auth test. The endpoint's *mock happy path* is DB-gated (it reads
preferences) — see operational notes below.

---

## The feature is mostly *reuse* — the new surface area is small

**Why.** Adding a fridge scan sounds big, but inventory already has a working on-ramp: type
`"500 g Nudeln"` → `parse()` → `searchIngredients` (pg_trgm autocomplete) → save. The photo
only replaces the *typing* of the names. So the vision step's entire job is to produce a list of
**names**, which then flow down the exact same path. `InventoryItem` is unchanged (free-text
`name`, nullable `quantity`/`unit`), so there is **no migration**. The genuinely new pieces are
just three: a vision service call, an upload endpoint, and a review screen.

**Django analogy.** It's a second `<form>` that pre-populates the *same* `ModelForm` with
`initial=` values pulled from an external source. The form, its validation, and its save path are
untouched; you only added a new way to seed the initial values. A user who never opens the camera
sees no difference.

**The payoff of resisting scope.** Because detected items become ordinary inventory rows through
the existing owner-scoped command (`addInventoryItems` → `createManyForUser`), they show up in the
pantry, feed recipe generation, and delete-on-account-delete *for free*. No new storage, no new
ranking, no new identity model.

## Why an endpoint, not a remote function (binary input)

**Why.** Everywhere else, the browser talks to the server through **remote functions** (`query` /
`command`) — typed RPC, JSON in/out. But an image isn't JSON; it's `multipart/form-data` bytes.
Remote-function commands are built around a Zod-validated JSON body, so binary uploads go to a
plain SvelteKit `+server.ts` endpoint instead (`inventory/scan/+server.ts`), which can call
`request.formData()`. This matches the existing rule that *streaming* AI also lives on endpoints
(`cook/generate`, `recipes/[id]/chat`) — remote functions can't stream either. The boundary is the
same regardless: `requireUser()` → validate → AI service → owner-scoped result.

**Django analogy.** Remote functions are your typed DRF JSON viewset; the scan endpoint is a
hand-written `View` that reads `request.FILES['image']` because the payload is multipart, not
JSON. Same auth and validation discipline, different content type.

**Guardrails on the endpoint.** Because it accepts an upload it does the upload-specific checks the
JSON path never needs: a size cap (`≤ 8 MB`), a MIME allow-list (`jpeg|png|webp` → `415`/`413`),
and a per-user cooldown (the vision call is the priciest path). These map to clean HTTP errors
before any model work happens.

## `generateText` + `Output.object` — structured output *without* streaming

**Why.** Recipes stream (`streamText`) because watching them fill in is the UX. A fridge scan is
the opposite: a single, small JSON list that's useless until it's complete — you can't review half
a row. So `vision.ts` uses **`generateText`** (one shot, resolves once) with the *same* structured-
output mechanism the recipe path uses: `Output.object({ schema })`. The model is forced to return
JSON matching a Zod schema (`detectedIngredientsSchema`), and `result.output` is the validated
object. We never parse raw model text or trust unvalidated output.

```ts
const result = await generateText({
  model: visionModel,
  output: Output.object({ schema: detectedIngredientsSchema }),
  system: buildVisionSystem(),
  messages: [{ role: 'user', content: [
    { type: 'text', text: buildVisionUser(locale) },
    { type: 'image', image, mediaType }   // <-- the image part
  ]}]
});
```

**The image part is the only new SDK shape.** A user message's `content` can be an array of
*parts*; an `{ type: 'image', image: Uint8Array, mediaType }` part carries the photo. The Vercel AI
SDK keeps this provider-neutral — the same `image` part works whether `visionModel` is Anthropic or
another vendor — so, as everywhere, only `provider.ts` names a vendor (`visionModel`,
`AI_VISION_MODEL`, default `claude-haiku-4-5`).

**Don't use the deprecated helpers.** `generateObject` / `streamObject` are deprecated in this SDK
version; structured output always goes through `Output.object` on `generateText` / `streamText`.

## Image → tokens: why the client downscales to 1568 px

**Why.** A vision model doesn't see pixels for free — it tiles the image and each tile costs input
tokens. Anthropic's models cap a tile's long edge at **1568 px** and downscale anything larger
server-side anyway, so sending a 12-megapixel phone photo just wastes upload bandwidth and gives
the model nothing extra. `scan.ts` downscales in the browser via a `<canvas>` *before* upload:
smaller payload, fewer tokens, and — the privacy win — **less of the user's home photo travels at
all**, and re-encoding to JPEG strips EXIF (GPS, device model). `imageOrientation: 'from-image'`
bakes the camera's rotation flag into the pixels so the model sees the photo upright.

**Django analogy.** This is the `Pillow` thumbnail step you'd run in a Celery task before storing an
upload — except here it runs in the *browser* (no server CPU, no `sharp` dependency) and the result
is never stored at all. The canvas is the client-side `Image.thumbnail((1568, 1568))`.

**Why client-side and not `sharp` on the server.** For MVP the model already resizes and the client
already shrank it, so a server image library would be redundant weight. It's listed as an explicit
out-of-scope option for if server-side normalization ever becomes necessary.

## Process-and-discard: the image is never stored

**Why.** A photo of someone's fridge is more sensitive than recipe text. The privacy-minimizing
default is: hold the bytes only for the model call, then drop them — **no disk, no DB, no bucket.**
With nothing stored, there is nothing to leak, export, or retain. The endpoint reads
`request.formData()`, passes the bytes to `extractIngredients`, and returns candidate names; the
`Uint8Array` simply goes out of scope. Anthropic (already an Art. 28 processor for recipes)
receives the image transiently; the privacy policy §7 gained this purpose and the "not stored"
statement.

**Django analogy.** Instead of an `ImageField` (which writes to `MEDIA_ROOT` and a DB column), think
of reading `request.FILES['image'].read()` into a local variable, using it, and never calling
`.save()`. The bytes live for one request and vanish.

## Names are the model's job; quantity is the user's

**Why.** A model **cannot weigh loose food** from a picture — "350 g of carrots in the drawer" is
not recoverable. So the prompt forbids estimating loose-food weight and the schema is names-first.
The one quantity it *may* give is a **discrete `count`** for clearly countable units (6 eggs, 2
yoghurt pots) read off the scene or a printed label. The review screen pre-fills the quantity from
`count` (with the countable unit `Stück`) when present, and leaves it **empty** otherwise for the
user to fill. Either way the user confirms every row before anything is written — the model never
auto-mutates inventory (the standing AI rule, same as recipe chat suggesting in prose while the
edit form does the writing).

**Django analogy.** The model fills `initial=` on a `BoundField`; the human still reviews and
submits. `confidence` is metadata to flag shaky reads (low-confidence rows sort last and show a
badge), not a value that bypasses review.

## The mock fallback keeps agent mode offline

**Why.** Golden rule: core paths run with **no API key** and no network. With `hasApiKey` false,
`extractIngredients` accepts (and ignores) the image and returns a canned German item list flagged
`mock: true`, which drives a "Demo scan" badge — the exact pattern the recipe/chat mocks use. So
`bun run dev`, agent mode, and CI exercise the whole flow — upload, review, batch save — without a
key. The endpoint test stubs `$env/dynamic/private` to an empty env to force this path.

**Django analogy.** A settings-flag-driven fake backend (like swapping the email backend to
`locmem` in tests) so the feature is fully exercisable without the paid third party.

## A small but important boundary detail: the client type is a *mirror*

**Why.** The detection result's shape is defined twice on purpose. The server owns
`detectedIngredientsSchema` (Zod) in `$lib/server/ai/`. The client (`$lib/inventory/types.ts`)
declares its own `ScanResult`/`DetectedItem` **mirror** instead of importing the server type —
because client code must never reach across the SvelteKit server boundary into `$lib/server/*`
(those modules can hold secrets and server-only deps). The endpoint's JSON contract is what keeps
the two in sync.

**Django analogy.** Like a TypeScript DTO generated from a DRF serializer: same shape, but the
front end doesn't `import` the Python serializer — it depends on the wire contract. Here it's a
hand-kept mirror rather than codegen.

**Testing the review logic without a DOM.** The repo has no component-test harness (no
testing-library/jsdom), so the review screen's real logic — building rows from candidates, the
confidence sort, de-DE quantity parsing, dropping blank rows on submit — is extracted into pure
functions in `scan.ts` (`buildReviewRows`, `parseQuantity`, `toInventoryItems`) and unit-tested
with `bun:test`. The `.svelte` file is then a thin shell over tested logic — the same instinct as
keeping `parse.ts` framework-free.

## What you should know (operational notes)

Practical things that aren't obvious from the code:

- **It runs with no key today.** Out of the box (`ANTHROPIC_API_KEY` unset) the scan returns a
  canned German list with a "Demo scan" badge — the whole flow is clickable offline. To turn on
  **real** detection, set `ANTHROPIC_API_KEY` in `.env`; optionally `AI_VISION_MODEL=claude-sonnet-4-6`
  if Haiku's accuracy on cluttered fridges disappoints. No code change — both are env-only.
- **One test needs a database.** `bun test src/lib/server/ai src/lib/inventory` passes anywhere.
  The scan endpoint's *mock happy path* test reads user preferences, so it's gated on a running
  Postgres (`bun run db:docker`, then `DATABASE_URL` set) — exactly like the existing cook/chat
  DB tests. In an environment with no DB it reports one expected `ECONNREFUSED` failure; that's the
  harness, not the code.
- **Browser self-check (what to actually click):** `/inventory` → "Scan fridge" → pick any image →
  a review card appears with names filled and quantities mostly empty → set a couple of quantities,
  remove a row → "Add all" → the items show up in the pantry below. On a phone the button opens the
  rear camera (`capture="environment"`); on desktop it's a file picker. Fire several scans in a row
  to see the `429` cooldown.
- **The `count` pre-fill is a judgment call.** The plan's prose said "empty quantity," but the model
  emits a discrete `count` for countable units (6 eggs), and the schema captures it — so the review
  screen pre-fills `6 Stück` rather than waste it. The cost: a confidently-wrong count is a value you
  must notice and clear. If you'd rather show it as a hint only, it's a one-line change in
  `buildReviewRows` (`scan.ts`). Flagged again under open questions.
- **Privacy posture is "nothing stored."** The photo is held in memory for one model call and
  dropped — no disk, no DB, no bucket. That's now disclosed in privacy policy §7 (de + en). If a
  future feature ever needs to *keep* an image (re-analysis, audit), that's a new ADR with a
  retention policy and disclosure — not a quiet change here. The `deferred-rules.md` upload row is
  updated to say so.
- **Cost is negligible but unmetered.** ~half a cent per photo. There's a per-user cooldown but no
  hard budget cap across the AI surfaces yet — fine for now, noted as an open question.
- **The autocomplete is duplicated, on purpose.** `ScanReviewRow` has its own compact combobox
  rather than reusing `SmartIngredientInput` — because that component is a single combined
  "qty unit name" field with its own submit button, which doesn't fit a batch review with separate
  quantity fields. The ADR's "reuse" is about the *data path* (`searchIngredients` → pg_trgm), which
  both share, not the Svelte component. `SmartIngredientInput` was left untouched, as the plan required.

## Open questions worth discussing

- **Should `count` pre-fill quantity at all?** The plan said "empty quantity"; we chose to pre-fill
  the discrete `count` (6 eggs → `6 Stück`) because the schema captures it and it saves typing. The
  trade-off: a confidently-wrong count is a value the user must notice and clear. Keep pre-fill, or
  show the count as a hint only?
- **Multi-photo capture.** MVP is one still photo; a full fridge often needs two or three angles.
  Stitching/merging detected lists across photos (dedup by name) is the obvious next step — worth a
  follow-up ADR, or leave it to repeated single scans?
- **Per-user AI cost cap.** Scanning is cheap (~half a cent/photo) and we added a per-user cooldown,
  but there's still no hard usage cap across the AI surfaces. Is the cooldown enough, or does the
  image path justify finally adding a metered budget (tracked in ADR 0006's open points)?
- **Confidence is model self-report.** `high`/`medium`/`low` is the model grading itself, which is
  only loosely calibrated. Is sorting/flagging by it useful, or does it imply more precision than
  it has?
