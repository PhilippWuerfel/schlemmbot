# schlemmbot — Streaming generation, per-recipe chat & recipe management

**Status:** 📝 Planned (2026-06-08). Follows
[`2026-06-05-cooking-companion-ai-recipe-generation.md`](./2026-06-05-cooking-companion-ai-recipe-generation.md)
(✅ implemented). Extends ADR
[`0006-ai-cooking-companion.md`](../decisions/0006-ai-cooking-companion.md). Learning notes go to
[`../learning/cooking-companion.md`](../learning/cooking-companion.md).

> **Superseded note (2026-06-09):** Phase 5 (chat-driven edit — the `proposeRecipeEdit` tool,
> `proposeEdit` command, `RecipeProposalReview` diff, and "Save as a copy") was implemented and
> later **removed** for simplicity. The chat now suggests changes in prose; recipes are changed
> only via the manual edit form. This doc is kept as a historical record — see ADR 0006's
> 2026-06-09 revision and the learning doc for the current state.

**Date:** 2026-06-08

**Goal:** evolve the AI cooking companion from "click Generate, wait, get three cards" into a
streaming, conversational experience, and give recipes the management they currently lack:

1. **Streaming recipe generation** — recipe cards fill in progressively instead of blocking.
2. **Recipe management** — update (incl. title) and delete owner-scoped recipes.
3. **Persisted per-recipe chat** — ask questions about a recipe; history survives reloads.
4. **Chat-driven edits** — natural-language edit requests produce a structured, human-confirmed
   proposal that the user can Update in place or Save as a copy.

> **Scope discipline (owner, 2026-06-08):** keep it simple. **No** recipe variant/parent
> modeling (a "copy" is a plain independent recipe; rename/delete is manual). **No** per-user
> usage logging / cost caps yet (deferred ADR change point). Cost is controlled by cheap defaults
> (`maxOutputTokens`, windowed history, input caps, a cacheable chat prefix), not new infrastructure.

---

## Audience & how to read this

The owner is a **Python/Django developer learning Svelte + SvelteKit + Prisma Next**. Every phase
states **why** before **how**, with a Django analogy where one helps. Legend (same as prior plans):

- 🤖 = Claude does it (mechanical / config / intricate scaffolding / the *first* example of a pattern)
- 🙋 = owner does it (the learning reps — Svelte/SvelteKit; or "run it and observe")

No teaching comments land in the code — explanations are collected in the learning doc.

**Delivery:** 5 phases, each an independently reviewable unit. Claude pauses for owner review
between phases. Nothing is merged mid-epic without review.

---

## Why now

The generation feature shipped (ADR 0006) but the UX blocks on a single buffered response, and
recipes are **read-only with no delete** — the ADR itself flagged recipe management as the next
need-to-have. Two capabilities the prototype lacked — *conversation* about a recipe and *editing*
— are the natural next step, and both need a **streaming transport** the current remote-function
`command` cannot provide. This plan establishes that transport once and reuses it for generation
*and* chat.

### The transport decision (why endpoints, not `query.live`)

SvelteKit remote functions now have a streaming primitive, `query.live` (an async generator
surfaced as a reactive resource). We **evaluated and rejected it** for this work: `query.live` is
modelled as a *continuously-updating real-time read subscription* — cached, shared across
component instances, auto-reconnecting. That is the wrong shape for a **one-shot, side-effecting**
generation (it persists recipes) and for a **chat turn**; an auto-reconnect re-firing an expensive
generation, or a DB write inside a "live read", are both smells.

So: **streaming AI runs behind a dedicated `+server.ts` endpoint**, upholding the *same* guardrails
as the remote functions (`validate → requireUser → owner-scoped models → 503 on failure`). Remote
functions stay for every non-streaming mutation/query. *Django analogy:* moving the AI views from a
plain `JsonResponse` to a `StreamingHttpResponse` endpoint, while the rest of the app keeps its
normal views. This is **additive transport, not an architecture migration.**

---

## Locked decisions

- **Streaming transport:** dedicated `+server.ts` endpoints, same guardrails as remote functions.
  `query.live` evaluated and rejected (real-time read subscription — wrong fit).
- **Structured output uses the v6 API** — `streamText` (and `generateText` for one-shot calls)
  with an `Output.object({ schema })` setting; the `generateObject` / `streamObject` helpers are
  deprecated. Both generation and chat reuse the existing Zod schema and prompt-snippet design.
- **Model split:** `AI_MODEL` → **`AI_RECIPE_MODEL`** (generation, stronger — Sonnet);
  add **`AI_CHAT_MODEL`** (chat, cheaper/faster — Haiku 4.5). Only `provider.ts` names a vendor.
- **Persisted chat:** new owner-scoped `Conversation` / `Message` models, cascade-wired to `User`
  *and* `Recipe`, joining the existing account-deletion cascade.
- **Recipe management:** owner-scoped update (incl. title) + delete.
- **Chat-driven edits — natural-language, two-step routing:**
  - The chat (`streamText`, cheap model) carries a **proposal-only tool** `proposeRecipeEdit`
    (input `{ changeSummary }`, **no `execute`** — surfaced to the client, never writes). System
    prompt: *answer questions as text; call the tool only when the user wants to change the recipe.*
  - When the tool fires, the client calls the non-streaming **`proposeEdit` remote command** where the
    **stronger recipe model** rewrites the full structured recipe from the current recipe + windowed
    conversation + change summary (`generateText` + `Output.object` + `recipeEditInput`, validated, **not** persisted).
  - The proposal renders as an **editable field-level diff**; **Confirm** offers **Update this
    recipe** (in-place) or **Save as a copy** (a new independent recipe). AI **never auto-mutates**.
- **Variants:** none. A "copy" is a plain recipe; organisation is manual rename/delete (YAGNI).
- **Cost controls (baked in):** `maxOutputTokens`; windowed chat history; Zod per-message input
  caps; byte-stable (cacheable) per-recipe chat prefix. Per-user usage logging **deferred**.
- **Offline/agent mode** stays green: no key → mock streams for generation, chat, and proposals;
  DB-gated tests skip without `DATABASE_URL`.

## Pre-phase checks (confirmed at the start of the relevant phase)

- The prisma-next **migration command** (from `package.json` scripts) — Phase 4.
- **`@ai-sdk/svelte`** `Chat` + tool-part handling API in `ai` v6 (`bun add @ai-sdk/svelte`) — Phases 4–5.

---

## Phase 1 — Foundation (docs + config; no behavior change) 🤖

**Why first.** Record the decisions before code references them, and make the model split a
one-place change everything else builds on.

- `src/lib/server/ai/provider.ts` — `recipeModel = anthropic(env.AI_RECIPE_MODEL || 'claude-sonnet-4-6')`;
  add `chatModel = anthropic(env.AI_CHAT_MODEL || 'claude-haiku-4-5-20251001')`; `hasApiKey` unchanged;
  update the "one vendor file" comment to cover both models.
- `.env.example` — rename `AI_MODEL` → `AI_RECIPE_MODEL`, add `AI_CHAT_MODEL`.
- `docs/decisions/0006-ai-cooking-companion.md` — extend: streaming-endpoint **Transport** decision
  (+ why-not-`query.live`); model split; recipe management now in scope; persisted chat models;
  human-in-the-loop edit (proposal→diff→confirm; update or copy, no variants); cost-control
  defaults. Update **Hard Principles**, **MVP exclusions**, **Open Change Points**.
- `docs/agent-rules/ai.md` — broaden the "server boundary" rule to "remote function **or** streaming
  endpoint, same guardrails"; record the two models; add a rule: **AI never auto-mutates a recipe —
  edits are always user-confirmed.**
- `docs/learning/cooking-companion.md` — new sections: streaming transport & the `streamText` +
  `Output.object` API; why an endpoint over `query.live`; chat design + cost levers; the two-step
  tool→strong-model edit loop; "copy = plain recipe" simplicity.

**Tests:** none (docs/config). `bun run check` / lint stays green.

---

## Phase 2 — Streaming recipe generation 🤖 + 🙋 (client wiring)

**Why.** Remove the dead wait: cards materialise as the model emits them.

- `src/lib/server/ai/client.ts` — add `streamRecipes(ctx): { partialObjectStream, final: Promise<RecipeDraft[]>, mock }`.
  Live wraps `streamText({ model: recipeModel, output: Output.object({ schema: recipeDraftsSchema }), system: buildSystem(), prompt: buildUser(ctx) })`;
  `recipes = Promise.resolve(result.output).then(o => o.recipes)` — **only the validated final object is persisted**;
  `partialObjectStream = result.partialOutputStream`.
  Mock builds `mockRecipes(ctx)` and fakes a progressive stream.
- `src/lib/server/ai/mock.ts` — add a progressive-reveal helper (no `Date`/`random`).
- **New** `src/routes/(app)/cook/generate/+server.ts` — `POST`: validate body (`generateInput`) →
  `requireUser` (401) → owner-scoped prefs+inventory → `streamRecipes` → stream **NDJSON**:
  `{type:"partial",recipes}` repeated; on `final` → `createAiRecipesForUser` → `{type:"done",recipes,mock}`.
  Pre-stream failure → `error(503)`; mid-stream failure → `{type:"error",message}` then close.
  **Persist only at stream end** (nothing persisted on failure).
- `src/routes/(app)/cook/+page.svelte` — replace the `generateRecipes` command call with `fetch` +
  `ReadableStream` reader (NDJSON line-split); new `streaming` state renders fill-in draft cards;
  on `done` swap to persisted `results`; keep `isMock`/`errorMsg` UX.
- **New** `src/lib/components/recipes/StreamingRecipeCard.svelte` — renders a partial draft (no id).
- **Remove** `src/lib/remote-functions/cook.remote.ts` (single path).

**Tests:**
- `cook.remote.test.ts` → replaced by `src/routes/(app)/cook/generate/server.test.ts`: 401 unauth;
  503 on provider failure with **nothing persisted** (DB-gated).
- `generation.test.ts` — add a mock-stream test (snapshots grow monotonically; final equals
  `mockRecipes` and satisfies the schema).

---

## Phase 3 — Recipe management (update + delete) 🤖 + 🙋 (UI)

**Why.** Prerequisite for chat-driven edits, and the standing gap from ADR 0006.

- `src/lib/server/models/recipe.ts` — `updateRecipeForUser(userId, recipeId, draft)` (owner-scoped;
  transaction: update row fields incl. **title**; delete + recreate ingredients; returns updated
  `RecipeDetail` or `null` if not owned). `deleteRecipeForUser(userId, recipeId)` (owner-scoped;
  ingredients cascade via FK).
- `src/lib/schemas/recipe.ts` — `recipeEditInput`, an edit schema looser than the AI draft schema
  (nullable summary/prep, possibly-empty lists); the update command wraps it as `{ id, draft }`.
- **New** `src/lib/remote-functions/recipe.remote.ts` — `updateRecipe`, `deleteRecipe` commands
  (`requireUser`, owner-scoped). Non-streaming mutations → remote functions, per the ADR.
- Recipe **detail page** (`src/routes/(app)/recipes/[id]/+page.svelte`) — Edit (inline form) +
  Delete (confirm) controls.

**Tests:** owner-scoping (foreign user → `null`/no-op); 401; transactional ingredient-replace;
delete cascade.

---

## Phase 4 — Persisted per-recipe chat 🤖 + 🙋 (UI)

**Why.** Conversation about a recipe, grounded in that recipe + the user's hard constraints.

**Schema** (`src/prisma/contract.prisma`):
- `Conversation` — `id`, `userId` (FK → User, `onDelete: Cascade`), `recipeId` (FK → Recipe,
  `onDelete: Cascade`), `createdAt`, `updatedAt`, `messages Message[]`.
- `Message` — `id`, `conversationId` (FK → Conversation, `onDelete: Cascade`), `role String`,
  `content String`, `createdAt`, `@@index([conversationId])`.
- Add explicit back-refs `conversations Conversation[]` to `User` and `Recipe` (prisma-next needs them).
  Migration via the project's migrate script.

**Server:**
- `src/lib/server/models/conversation.ts` — `getOrCreateForRecipe`, `listMessages`, `appendMessage`,
  windowed fetch for the prompt. Owner-scoped (conversation must match user+recipe).
- `src/lib/server/ai/chat.ts` — `buildChatSystem(recipe, prefs)` (byte-stable, cacheable prefix:
  role + recipe context + hard constraints) and `streamChat(...)`:
  `streamText({ model: chatModel, system, messages: windowed, tools: { proposeRecipeEdit }, maxOutputTokens })`.
  `proposeRecipeEdit` = **proposal-only tool** (input `{ changeSummary: string }`, **no `execute`**),
  with the system prompt instructing the model to answer questions as text and call it only for
  edit intent. Mock: canned streamed text when `!hasApiKey`.
- `src/lib/schemas/chat.ts` — per-message length cap + messages array (input cost guard).
- **New** `src/routes/(app)/recipes/[id]/chat/+server.ts` — `POST`: validate → `requireUser` →
  load **owned** recipe (404 if foreign) + prefs → persist user message → `streamText` (windowed
  history, `maxOutputTokens`, the tool) → persist assistant message on completion → stream response;
  503 on failure; demo stream in mock mode.

**Client:** `@ai-sdk/svelte` `Chat` wired to the endpoint on the detail page; existing messages
hydrated via the page load; input `maxlength`. Text parts render normally; a `proposeRecipeEdit`
tool part triggers the Phase 5 flow.

**Tests:** endpoint 401 / 404-foreign-recipe / 503; message persistence; history windowing;
conversation owner-scoping; mock stream; **extend the `delete-user` cascade test** to assert
conversations + messages are removed.

---

## Phase 5 — Chat-driven edit (proposal → diff → confirm) 🤖 + 🙋 (UI)

**Why.** Turn "make it vegan" in chat into a safe, reviewable change — using the whole conversation.

- **`proposeEdit` remote command** (`recipe.remote.ts`; non-streaming → a command, not an endpoint) —
  `requireUser` → owned recipe + prefs → `generateText({ model: recipeModel /* stronger */,
  output: Output.object({ schema: recipeEditInput }), ... })` grounded in **the current recipe + the windowed conversation +
  the change summary**, excluded ingredients and dietary preference still enforced as hard constraints. Returns a **validated,
  unpersisted** proposed draft. Mock variant; 503 on failure.
- **Client diff UI** (detail page) — field-level current-vs-proposed diff
  (title/summary/servings/prep/ingredients/steps); inline-editable proposal; **Confirm →**
  "Update this recipe" (Phase 3 `updateRecipe`) **or** "Save as a copy" (existing create path);
  Cancel discards. User edits re-validated against `recipeEditInput` before apply. On apply, send a
  tool result back so the assistant can acknowledge and the conversation stays coherent.

**The full loop:** ask questions (cheap text) → say "make it vegan" → cheap model fires the tool with
a summary → strong model builds an accurate full proposal from the conversation → review/tweak the
diff → Confirm applies it as an update or a copy. Natural language throughout, context-aware,
human-confirmed, AI never auto-mutates.

**Tests:** the `proposeEdit` command returns a schema-valid draft (mock) + owner-scoping; apply-as-update and
apply-as-copy paths; never auto-applies.

---

## Cross-cutting invariants

- **Provider-agnostic** preserved: only `provider.ts` names a vendor; `streamText` / `generateText`
  (with `Output`) are neutral.
- **Untrusted model output** is always validated by the appropriate Zod schema before persistence
  (`recipeDraftsSchema` for generation, `recipeEditInput` for edits).
- **Server boundary** holds for every AI surface (endpoint or remote function): validate →
  `requireUser` → owner-scoped → 503.
- **Offline/agent mode** never needs the network or a key.

## Risks

- Persist-at-stream-end + mid-stream error semantics (Phase 2).
- prisma-next migration mechanics & explicit back-refs (Phase 4).
- `@ai-sdk/svelte` v6 `Chat` + tool-part handling specifics (Phases 4–5).
- `DeepPartial` rendering of streamed drafts (Phase 2).
