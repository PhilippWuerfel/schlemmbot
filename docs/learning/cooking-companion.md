# Learning notes — Cooking companion (AI recipe generation)

Companion to [`../plans/2026-06-05-cooking-companion-ai-recipe-generation.md`](../plans/2026-06-05-cooking-companion-ai-recipe-generation.md).
Teaching content lives here (not in code comments). Each section: **why** the design is
what it is, the Django→SvelteKit analogy, and open questions worth discussing.

---

## The shape: remote function as a DRF view

**Why.** The Cook tab stays put after generating (submit-and-stay), so the client calls a
remote-function `command` — not a form action. The command (`cook.remote.ts`) is deliberately
thin: validate input → resolve the user → load owner-scoped context → call a service →
persist → return. *Django analogy:* it's a DRF `APIView` — the view validates the request,
checks `request.user`, calls a service, and serializes the result. The "service" here just
happens to call an LLM before the ORM. All the real work lives below the view, in
`src/lib/server/`.

- The split we discussed earlier holds: `remote-functions/` is the HTTP-reachable boundary
  (validation + auth always live here); `server/ai/` and `server/models/` are server-only
  logic the browser can never reach.

## Provider-agnostic AI (avoiding vendor lock-in)

**Why.** You asked not to be tied to one model vendor. The Vercel AI SDK gives a neutral
`generateText`/`streamText` call (with an `Output` schema for structured results); the only
vendor-specific line is in `provider.ts`
(`anthropic('claude-sonnet-4-6')`). Swapping to OpenAI/Mistral is a one-file change plus an
env key — the rest of the code never imports a provider package. *Django analogy:* like
coding against Django's cache *interface* instead of importing `redis` directly — you can
switch the backend without touching call sites.

- **Trade-off (worth knowing):** the abstraction makes provider-specific extras (Anthropic
  prompt caching, thinking/effort) less first-class. Acceptable for the MVP; we revisit if
  cost becomes real. `buildSystem()` is already byte-stable so caching can hook in later.
- The model is env-configurable (`AI_RECIPE_MODEL`; renamed from `AI_MODEL` in the 2026-06-08
  plan when a separate `AI_CHAT_MODEL` was added), defaulting to `claude-sonnet-4-6`.

## Prompt design — composable snippets, PHD as guidance

**Why.** The model gets two strings: a **system** prompt (the stable frame) and a **user**
message (this request). We assemble both from named, optional *snippets* (`prompt.ts`) — each
returns its text or `null` to omit itself. Adding or removing context (a future per-user
cookbook, seasonality, …) is editing one array, not rewriting the prompt. *Django analogy:*
like composing a page from template `{% include %}` partials instead of one giant template —
you add or drop a partial without touching the rest.

- **Two layers, on purpose.** SYSTEM snippets are static (role + the PHD reference) so
  `buildSystem()` stays *byte-stable* — that lets it become a cacheable prompt prefix later
  (a cache hit needs the exact same leading bytes). Anything per-user/per-request goes in the
  USER snippets. So a future personal cookbook plugs into the USER layer, keeping the system
  prefix frozen.
- **PHD grounding comes from the data, not prose.** We point the model at the
  `phd-reference-values` table rather than re-asserting "plant-forward" in a sentence — one
  source of truth, so adding more PHD context later doesn't leave a hand-written line to drift.
- **PHD is default guidance the user can override.** An explicit free-text request ("a beef
  stew") may pull a recipe away from the PHD defaults. But **allergies and dietary preference
  are hard constraints** — a vegan never gets meat, an allergen is never included. The
  hierarchy: hard constraints (safety/identity) > explicit request > PHD default.

## Structured outputs — and why we validate model output

**Why.** `schema.ts` is one Zod schema used twice: it tells the model the exact JSON shape to
return (the `Output.object` schema) *and* validates what comes back. An LLM is an untrusted
input source — a draft that fails the schema is treated as an error, never persisted. The
prototype used a tool-call hack to force JSON and didn't validate; we get first-class
structured output and validation from the same definition. *Django analogy:* a
`ModelForm`/serializer that both *describes* the expected fields and *rejects* anything that
doesn't conform — you'd never `Model.objects.create(**request.data)` on raw input.

## Offline by default — the mock fallback

**Why.** AGENTS.md requires core development to run without external SaaS. So `client.ts`
checks `hasApiKey`: no key → return `mockRecipes(...)` flagged `mock: true`; the UI shows a
"Demo recipes" badge. `bun run dev`, agent mode, and CI all work with no network and no key;
live generation is purely opt-in. *Django analogy:* the `console` email backend in
development — same interface, no external dependency, and you can clearly tell test output
from the real thing.

- Because the contract is identical (same return type, same schema), the tests exercise the
  real agent-mode path: `mockRecipes` output must pass the same schema the UI trusts.

## Persistence — no new schema, transactional insert

**Why.** A generated recipe is just an ordinary owner-scoped `Recipe` row plus its
`RecipeIngredient` children (ADR 0005) — so it shows up in the Recipes tab and detail view
for free, with **no migration**. Prisma Next has no nested create, so
`createAiRecipesForUser` creates the recipe then its ingredients, wrapped in
`db.transaction(...)` so a generation lands completely or not at all. *Django analogy:*
`transaction.atomic()` around a parent `.create()` followed by child `.create()` calls.

## Error handling — a clean 503

**Why.** A provider outage shouldn't leak internals or 500. The command wraps the AI call in
`try/catch` and maps any failure to `error(503, ...)` with a friendly message; the UI keeps
any previously shown results and renders an inline alert. *Django analogy:* catching a
downstream `requests` failure in the view and returning `Response(status=503)` instead of
letting the 500 bubble.

---

# Streaming, chat, recipe management & editing

Companion notes for [`../plans/2026-06-08-streaming-chat-recipe-management.md`](../plans/2026-06-08-streaming-chat-recipe-management.md),
built in five reviewable phases: foundation (model split + ADR) → streaming generation → recipe
management → persisted chat → chat-driven edits. The reasoning behind each is below.

## Why streaming needs a different transport

**Why.** The first version called a remote-function `command` — one request in, one buffered
JSON value out. That's why the Cook tab freezes until all three recipes are ready. Token
streaming needs a channel that pushes *incremental* data, and a `command` has none. *Django
analogy:* you're moving from a view that `return JsonResponse(...)` to a `StreamingHttpResponse`
(or Server-Sent Events) — same auth and validation, but the response is a generator, not a value.

- **We use a dedicated `+server.ts` endpoint, not `query.live`.** SvelteKit *does* now have a
  streaming remote function (`query.live`, an async generator), but it's built for *real-time read
  subscriptions* — it's cached, shared between components, and auto-reconnects. A recipe generation
  is a one-shot that also *writes* (it persists recipes); you do not want it silently re-firing on
  a reconnect, and a DB write doesn't belong in a "live read". So streaming AI gets an endpoint;
  remote functions keep every non-streaming mutation/query. This is *additive* — not a migration.
- **Structured output is `streamText` + `Output.object` (v6).** The older `generateObject` /
  `streamObject` helpers are deprecated in the AI SDK; structured results now flow through an
  `output: Output.object({ schema })` setting on `streamText` (and `generateText` for one-shot
  calls). Same inputs (model, the same Zod `schema`, system, prompt) — the result exposes
  `partialOutputStream` (progressively-filled drafts) plus `output`, a promise of the final,
  validated object. The validation guarantee is intact: partials are display-only; we persist
  only the resolved `output`. *Django analogy:* same serializer, two render modes — one buffered,
  one streamed.
- **The wire is newline-delimited JSON (NDJSON), read by a small custom client.** The endpoint
  emits one JSON object per line — `{type:"partial",recipes}` repeatedly, then `{type:"done",…}`
  or `{type:"error",…}`. The Svelte page reads `response.body` with a `TextDecoder`, splits on
  `\n`, and updates reactive state. We did *not* add `@ai-sdk/svelte`: the same ~40-line reader
  serves generation *and* chat, it's trivial to test, and it keeps the dependency surface small.
  The same pattern is reused verbatim by the chat endpoint.

## Two models, split by cost

**Why.** Generation runs occasionally and wants quality; the per-recipe chat runs many turns and
wants to be cheap. So `provider.ts` exports two env-configured models — `recipeModel`
(`AI_RECIPE_MODEL`, stronger) and `chatModel` (`AI_CHAT_MODEL`, cheaper/faster). The old single
`AI_MODEL` is renamed `AI_RECIPE_MODEL`. *Django analogy:* like pointing two Celery task types at
different worker queues — same broker, different cost/throughput profiles per workload.

## Recipe management — edit, delete, copy

**Why.** Auto-saved recipes were read-only, so the catalog filled with drafts you couldn't fix or
remove. Editing and deleting are ordinary **mutations**, so they stay remote-function `command`s
(`updateRecipe`, `deleteRecipe`, `createRecipe`) — only *streaming* needs an endpoint. Each is
owner-scoped in the model and a non-owned id surfaces as a clean `404`. *Django analogy:* the
update/delete views are plain DRF actions; only the token-streaming ones became SSE endpoints.

- **The edit schema is deliberately looser than the AI draft schema.** `recipeDraftSchema` (what
  the model must produce) requires a summary, a prep time, and at least one ingredient + step. But
  a *stored* recipe may legitimately have none of those, so editing uses a separate
  `recipeEditInput` with nullable summary/prep and possibly-empty lists. Forcing the strict schema
  on edits would block clearing a field. *Lesson:* "the schema the model fills" and "the schema a
  human may edit to" are different contracts even over the same table.
- **An ORM gotcha worth remembering:** in this Prisma-Next client, `.where(...).delete()` removes
  only the **first** matching row (it returns `Row | null`). Replacing a recipe's ingredient set
  with `.delete()` left all-but-one behind — a unit test caught it. Use `.deleteAll()` /
  `.deleteCount()` for set operations; `.delete()` is for a unique row. (See the
  `reference-prisma-next-delete-single-row` memory.)
- **Update replaces the whole ingredient set in a transaction** (Prisma-Next has no nested upsert),
  so a partial edit can't leave stale children. `RecipeEditForm` is a controlled form taking an
  *actions* array, so the manual edit ("Save changes") and the proposal review ("Update" / "Save as
  a copy") reuse one component.

## Persisted chat — bounded by design

**Why.** A per-recipe chat is grounded in *that* recipe (title, ingredients, steps) plus the
user's hard constraints (allergies/dietary still win). History is persisted in new owner-scoped
`Conversation` / `Message` models so it survives reloads, and — like every owner-owned row — it
cascade-deletes with the user *and* the recipe. *Django analogy:* a `Conversation` FK'd to both
`user` and `recipe` with `on_delete=CASCADE`, exactly like the inventory/preferences models.

- **Cost is controlled by cheap defaults, not infrastructure.** `maxOutputTokens` caps each reply;
  a **windowed history** sends only the last N turns (so a long chat doesn't grow input cost
  unbounded); Zod caps each message length. And the chat prompt reuses the byte-stable-prefix idea
  from generation — role + recipe context first (identical every turn → cacheable later), the
  volatile conversation after. A per-user spend cap / usage log is deferred until spend is real.

## Editing by conversation — model-routed, human-confirmed

**Why.** We want one chat box where "Can I swap butter for oil?" gets an *answer* and "make it
vegan" produces an *edit* — without the user flipping a mode switch. The model routes this via a
**tool**: the chat (`streamText`) carries a proposal-only tool, `proposeRecipeEdit`, and the system
prompt says *answer questions as text; call the tool only when the user wants to change the recipe.*
Because the model has the whole conversation in context, the edit reflects everything discussed.

- **Two-step, by design.** The cheap chat model only *detects* the intent and emits a one-line
  summary via the tool; the client then calls a **non-streaming `proposeEdit` remote command**
  where the *stronger* `recipeModel` rewrites the full structured recipe (`generateText` + `Output`
  + `recipeEditInput`) from the recipe + windowed conversation + summary. Cheap model routes, strong
  model does the careful rewrite — best quality per token. It's a command (not an endpoint) because
  it returns one object, not a stream; a provider failure maps to `503`, and the result is *not*
  persisted — it's a proposal for review.
- **The AI never auto-mutates.** The tool has no `execute` — it can only *propose*. The proposal
  renders as an editable field-level diff; the user tweaks it and Confirms, choosing **Update this
  recipe** or **Save as a copy**. *Django analogy:* a view that returns a *draft for confirmation*
  (a `ModelForm` pre-filled with suggested values) instead of committing — the user submits it.
- **No variant modelling (YAGNI).** A "copy" is just a plain, independent `Recipe`. We deliberately
  skip `parentRecipeId` / version history; organising duplicates is manual rename/delete. We can add
  grouping later *if* duplicate titles actually become painful.

## Testing & end-to-end verification

**Why this shape.** There's no live API key in CI and no browser-test rig, so the strategy is:
make every AI path have an **offline mock** (mock recipes, a staggered mock stream, a mock chat
stream, a mock edit proposal), then test the *whole server stack* against a real database through
that mock. That gives true end-to-end coverage — endpoint/command → model → DB — without network or
cost, and the same mocks let the UI run offline.

- **Backend E2E = integration tests through the server boundary.** Each feature has a test that
  drives the actual handler against the DB: the generate endpoint streams partials and persists the
  recipes (and a provider failure → `503`, nothing persisted); the chat endpoint streams and
  persists both turns; `proposeEdit` returns a schema-valid proposal and 404s on a foreign recipe;
  update/delete/create are owner-scoped; conversations + messages cascade with the user *and* the
  recipe. DB-gated tests `skipIf(!DATABASE_URL)`.
- **UI E2E = a real browser pass.** With a mock-mode dev server (empty key → zero spend) the full
  flow was driven in a headless browser: log in → generate (streaming demo cards) → open a recipe →
  ask a question (streamed reply) → "make it vegan" → review the diff → Update → delete. Zero
  console errors. *Django analogy:* model/view tests for the backend, plus a Selenium smoke pass for
  the templates.
- **Two test-isolation lessons (bun `mock.module` leaks across files).**
  - `requireUser` imports `getRequestEvent` once; whichever test file loads it first binds that
    stub. So all `$app/server` stubs read one **shared global** for `locals`, not a per-file closure
    — otherwise a later file's `locals` never reaches the cached `requireUser`.
  - A test that stubbed the `$lib/server/models/recipe` **alias** via `mock.module` overrode it for
    *every* file importing that alias (the chat endpoint's owner-scope check broke). Fix: don't stub
    a shared alias — that guard test became a real DB-gated test. Tests that need the *real* module
    import it by relative path, which the alias stub doesn't capture.

## Open questions worth discussing

- **When to add cost controls?** Chat already bounds cost (`maxOutputTokens`, windowed history,
  input caps, a cacheable prefix). A hard per-user cap + `AiUsageLog` is deferred until live spend
  is real — the hook point is a guard in the endpoint/command.
- **Prompt caching** would cut cost/latency on the frozen PHD and recipe prefixes; deferred because
  the vendor-neutral abstraction makes Anthropic `cacheControl` less first-class. Both prefixes are
  already byte-stable, so it's a later add.
- **A committed browser-test suite (Playwright)** would lock in the UI E2E that's currently a manual
  pass; not added yet because it needs auth/dev-server/DB wiring in CI.
