# ADR 0006: AI cooking companion — provider-agnostic recipe generation

## Status

Accepted. **Extended 2026-06-08** to cover streaming transport, per-recipe chat, and
recipe management — see
[`../plans/2026-06-08-streaming-chat-recipe-management.md`](../plans/2026-06-08-streaming-chat-recipe-management.md).
**Revised 2026-06-09:** the chat-driven edit ("propose") flow was removed for simplicity
and maintainability; the chat now suggests changes in prose and recipes are changed only
through the manual edit form. The original decisions below stand; the 2026-06-08 sections
are marked *(2026-06-08)*.
**Revised 2026-07-16:** generation and chat now use validated terminal stream events; chat
persists a completed exchange atomically.

## Context

The roadmap's Current Priority is the cooking companion: generate planetary-health-diet
recipes from the user's intent, inventory, and preferences (see
`docs/plans/2026-06-05-cooking-companion-ai-recipe-generation.md`). This is the first
feature that calls an external LLM, so it needs recorded decisions on three contract-level
questions: how we depend on a model provider, how core development stays runnable without
that provider (AGENTS.md *Ask First* — agent mode must work without external SaaS), and how
we keep untrusted model output from entering the data model.

The 2026-06-08 extension builds on these: the buffered "click Generate, wait" UX becomes
**streaming**, recipes gain **management** (update + delete — the standing gap this ADR
flagged), and a **per-recipe chat** lets the user ask questions and request edits in natural
language. All three need a streaming transport the remote-function `command` cannot provide.

## Decision

**The AI dependency is provider-agnostic.** All model access goes through the Vercel AI SDK
(`ai` + a swappable adapter, currently `@ai-sdk/anthropic`) and lives behind one module,
`src/lib/server/ai/`. Exactly one file — `provider.ts` — names a vendor; everything else is
neutral (`generateText` / `streamText` with an `Output` schema + Zod). Switching providers
is a one-file change (`@ai-sdk/openai` → `openai(...)`) plus the env keys. This is a deliberate
guard against single-vendor lock-in; the acknowledged trade-off is that provider-specific extras
(Anthropic prompt caching, thinking/effort) are reachable but less first-class through the
abstraction.

**Two models, split by use case *(2026-06-08)*.** `provider.ts` exports `recipeModel`
(`AI_RECIPE_MODEL`, default `claude-sonnet-4-6`) for generation, and
`chatModel` (`AI_CHAT_MODEL`, default `claude-haiku-4-5`) for the multi-turn chat. The
chat is the cost-sensitive path (many turns), so it runs the cheaper/faster model. The old
single `AI_MODEL` env var is renamed `AI_RECIPE_MODEL`. Still only `provider.ts` names a vendor.

**Streaming AI runs behind a dedicated endpoint, not a remote function *(2026-06-08)*.** The
remote-function `command` returns a single buffered value and cannot stream. Streaming AI surfaces
(recipe generation and chat, both via `streamText`) therefore run behind dedicated
`+server.ts` endpoints that uphold the **same guardrails** as the remote functions
(`validate → requireUser() → owner-scoped models → 503 on failure`). Remote functions remain the
home for every non-streaming mutation/query. This is additive transport, not a migration.
*Rejected alternative:* SvelteKit's `query.live` (an async-generator remote function) **can**
stream, but it is modelled as a continuously-updating real-time *read subscription* — cached,
shared across component instances, auto-reconnecting. That is the wrong shape for a one-shot,
side-effecting generation and for chat turns (an auto-reconnect must not re-fire an expensive
generation; a DB write does not belong in a "live read").

**A mock fallback keeps every runtime profile offline-capable.** When no `ANTHROPIC_API_KEY`
is set, the service returns canned-but-plausible drafts (`mock.ts`) and flags them
(`mock: true`) so the UI shows a "Demo recipes" badge; the streaming and chat paths likewise
emit faked/canned streams. `bun run dev`, agent mode, and CI run end-to-end with no network and
no key; live generation/chat is opt-in via the env key. The data-access and ownership behaviour
is identical across profiles — only model-generated vs. canned content differs.

**Model output is validated against the same schema the UI trusts.** `schema.ts` is the
single source of truth: it drives the structured output *and* validates what comes back
(the `Output` schema enforces it; a parse failure is treated as an error, not
persisted). We do not trust raw model output. For streaming generation, only the **final**
validated object is persisted (mid-stream partials are display-only). A provider failure surfaces
as a clean `503` — provider internals never leak to the client.

**Streaming success is explicit and terminal.** Generation and chat NDJSON events are validated
against shared client-safe Zod discriminated unions. Progressive events remain display-only and are
yielded immediately. Success requires exactly one `done`; malformed events, events after a terminal
event, and EOF without `done` or `error` are failures. Clients commit new completed state only after
`done` and remove failed optimistic chat state. A failed live provider request is never replaced by
mock output.

**The prompt is composable, and PHD is default guidance — not a hard rule.** The prompt is
assembled from named, optional **snippets** (`prompt.ts`) split across two layers: static
SYSTEM snippets (role + the PHD reference) that keep `buildSystem()` byte-stable/cacheable,
and per-request USER snippets (intent, inventory, preferences, free-text, rules). Context can
be plugged in or out by editing those arrays — the extension point for future per-user
grounding (e.g. a personal cookbook / favourites) is a USER snippet, so the system prefix
stays frozen. The planetary health diet is the **default guidance** an explicit free-text
request may override; **excluded ingredients and dietary preference remain hard constraints**
(the user's standing settings), never overridden. The per-recipe **chat** reuses this design: a
byte-stable, cacheable system prefix (role + recipe context + hard constraints) followed by the
windowed conversation.

**Recipe management *(2026-06-08)*.** Recipes become editable and deletable through owner-scoped
model functions (`updateRecipeForUser`, `deleteRecipeForUser`) exposed as remote-function
`command`s (non-streaming mutations stay on remote functions). Update is transactional and
replaces the ingredient set; delete cascades to `RecipeIngredient` via the existing FK.

**Per-recipe chat is persisted *(2026-06-08)*.** A `Conversation` (owner-scoped to `userId` +
`recipeId`) holds `Message` rows (`role`, `content`). Both cascade-delete from `User` *and* the
`Recipe`, joining the account-deletion cascade (ADR 0005-era work). The chat endpoint streams the
assistant reply, validates successful non-empty completion, then persists the user and assistant
messages in one transaction before emitting `done`. Cost is bounded by
`maxOutputTokens`, a windowed history (only the last N turns are sent), and Zod input caps.

**Chat-driven edits were removed *(2026-06-09)*.** An earlier iteration (2026-06-08) routed
natural-language edit requests through a proposal-only `proposeRecipeEdit` tool to a
*stronger*-model rewrite and a human-confirmed diff/review screen. It was removed for simplicity
and maintainability: the two-step flow was the most fragile path and overlapped with the manual
edit form. The chat now answers change requests in plain prose (substitutes, amounts, steps) and
the user applies them via the manual edit form. **The AI still never mutates a recipe.** No schema
change resulted — the proposals were always ephemeral (never persisted).

**Variants are not modelled *(deliberate simplicity)*.** Recipes carry no `parentRecipeId`, no
relation tracking, and no version history. Should a future feature create duplicates, organising
them is manual rename/delete; we can add grouping later if it becomes a real pain (YAGNI).

**Schema footprint.** Generated recipes remain ordinary owner-scoped `Recipe` rows (+
`RecipeIngredient` children) created through the existing path (ADR 0005), persisted in a
transaction so a generation lands completely or not at all; they appear in the catalog and detail
view for free. The 2026-06-08 chat work adds **only** the `Conversation` + `Message` models;
generation, editing, and copying need no further schema change.

**MVP exclusions (owner decision).** Out of scope this iteration: per-user cost caps / AI usage
logging, weekly PHD tracking, per-recipe PHD estimates, ingredient-embedding substitution, meal
planning, shopping lists, localized prompts, recipe variant/version modelling, conversational
editing. *(Now in scope as of 2026-06-08, previously excluded: recipe management and conversation.)*

## Hard Principles

- Only `src/lib/server/ai/provider.ts` names a model vendor; the rest of the app is
  provider-neutral (`generateText` / `streamText` with an `Output` schema + Zod). Two models are
  exported, `recipeModel` and `chatModel`, both env-overridable.
- Core development must run with no API key: no key → mock drafts / canned streams, flagged
  `mock: true` where surfaced.
- Validate model output with the same Zod schema the UI consumes; never persist unvalidated
  drafts. For streaming generation, persist only the final validated object.
- A stream succeeds only with one validated terminal `done`; EOF, malformed events, unacceptable
  provider finish states, and persistence failures cannot commit completed client state.
- Persist each completed chat exchange atomically, and never recover a failed live provider request
  with mock output.
- Every AI surface lives behind the same server boundary — a remote function **or** a streaming
  `+server.ts` endpoint — with identical guardrails: validate → `requireUser()` → owner-scoped
  models → AI service → owner-scoped write; a provider error maps to `503`.
- **The AI never mutates a recipe.** The chat only answers and suggests changes in prose; recipe
  writes happen only through the manual edit form (validated, owner-scoped commands).
- AI-generated recipes are ordinary `Recipe` rows (no variant modelling). The only AI-specific
  schema is the persisted-chat `Conversation` / `Message` pair.
- The prompt (generation and chat) is built from optional snippets with a byte-stable, cacheable
  system prefix; PHD grounding is sourced from the reference data and is guidance an explicit
  request may override — but constraints for excluded ingredients and dietary preference are never overridden.

## Notes

- Env: `ANTHROPIC_API_KEY` (optional; enables live generation/chat), `AI_RECIPE_MODEL` and
  `AI_CHAT_MODEL` (optional model overrides). All documented in `.env.example`.
- Where AI code lives and its rules: `docs/agent-rules/ai.md`.
- Recipes-per-generation (3), English output, and intent enum
  (`use_inventory` / `budget` / `explore`) are product choices captured in the plan and the
  shared `src/lib/schemas/cook.ts`.

## Open Change Points

- **Cost controls** (per-user cap, usage log) — chat already bounds cost with `maxOutputTokens`,
  windowed history, and input caps; a hard per-user spend cap + `AiUsageLog` is deferred until live
  spend is real. The natural home is a guard in the endpoint/remote function plus an `AiUsageLog`
  model.
- **Prompt caching** — when cost matters, add Anthropic `cacheControl` on the frozen prefixes
  (`buildSystem()` and the chat recipe-prefix are already byte-stable for this); the chat prefix is
  the biggest lever since it repeats every turn.
- **Per-user grounding** — a user's saved/favourite recipes (a personal cookbook) as an extra
  prompt snippet for more personal suggestions. Deferred; the snippet plug-in point exists in
  `prompt.ts` (`USER_SNIPPETS`).
- **Recipe variant/version grouping** — only if a future duplicate-recipe feature makes organising
  duplicates a real organisational pain; deliberately not modelled now.
- **Epicure ingredient embeddings** (arXiv 2605.22391) — a deferred substitution enhancement,
  gated on an ingredient-coverage check, not on hardware. See the plan's outlook.
