# AI features

Guardrails for code that calls an LLM. Background and rationale: ADR
[`0006-ai-cooking-companion.md`](../decisions/0006-ai-cooking-companion.md) and, for the
locale-driven prompt language, ADR
[`0007-localization.md`](../decisions/0007-localization.md).

## Where AI code lives

All model access lives behind `src/lib/server/ai/` (server-only — never import it from a
`.svelte` or client module). The split:

- `provider.ts` — **the only file that names a vendor.** Exports three models — `recipeModel`
  (`AI_RECIPE_MODEL`, generation), `chatModel` (`AI_CHAT_MODEL`, the cheaper chat model), and
  `visionModel` (`AI_VISION_MODEL`, the fridge-photo scan) — plus `hasApiKey`.
- `client.ts` — the provider-neutral generation entry point: `streamRecipes` (`streamText` +
  `Output.object` + Zod); mock fallback.
- `chat.ts` — the per-recipe chat (`streamText`) and its byte-stable, cacheable recipe-context
  prefix; mock canned stream.
- `vision.ts` — the fridge-photo scan: `extractIngredients(image, locale)` (non-streaming
  `generateText` + `Output.object` + Zod); localized candidate names, optional discrete
  counts, and confidence; mock canned list.
- `schema.ts` — the Zod schema: single source of truth for structured output *and* validation.
- `prompt.ts` — composable prompt **snippets**: static SYSTEM snippets (`buildSystem()`,
  frozen prefix + PHD grounding) and per-request USER snippets (`buildUser(ctx)`). Add/remove
  context by editing `SYSTEM_SNIPPETS` / `USER_SNIPPETS`; per-user context goes in the USER
  layer to keep the system prefix frozen.
- `reference.ts` / `data/` — the static planetary-health-diet grounding.
- `mock.ts` — offline drafts (and the progressive mock stream) for agent mode.

Streaming AI is reached through dedicated `+server.ts` endpoints (`cook/generate`,
`recipes/[id]/chat`), not remote functions. Non-streaming mutations stay on remote-function
commands (`recipe.remote.ts`: `updateRecipe` / `deleteRecipe`) — see the server-boundary rule.
**Binary (image) input** also goes to a `+server.ts` endpoint (`inventory/scan`), not a remote
function — see the vision sub-section.

## Vision (fridge-photo scan)

The third model surface (ADR [`0011-fridge-photo-ingredient-scan.md`](../decisions/0011-fridge-photo-ingredient-scan.md)).
A photo is scanned into structured candidates the user confirms; it never writes inventory.

- **The user owns quantity.** The model returns localized names, optional discrete `count`s
  for clearly countable units, and confidence; it never estimates loose-food weight. The
  confirm screen is the only write path, through the owner-scoped `addInventoryItems` command.
- **The image is transient.** Upload via `multipart/form-data` to the `inventory/scan` endpoint;
  the bytes are held only for the model call and are **never written to disk or the DB**. The
  client downscales to ≤ 1568 px first; the endpoint enforces a size cap, an image MIME
  allow-list, and a per-user cooldown.
- **Same boundary + mock rule as the other surfaces.** `requireUser()` → validate → `extractIngredients`
  → return candidates; a provider failure maps to `503`. No key → a canned list flagged `mock: true`.

## Rules

- **Provider-agnostic.** Use the Vercel AI SDK (`ai`) with a swappable adapter. Only
  `provider.ts` imports a provider package; everything else uses `generateText` /
  `streamText` with an `Output` schema + Zod. Make the models env-configurable
  (`AI_RECIPE_MODEL`, `AI_CHAT_MODEL`). Switching vendors is a one-file change. Do **not** use
  the deprecated `generateObject` / `streamObject` helpers — structured output goes through
  `Output.object({ schema })` on `generateText` / `streamText`.
- **No network in agent mode.** Core paths must run with no API key: when `hasApiKey` is
  false, return mock output flagged `mock: true` (drafts, streams, and chat all have a mock
  path). `bun run dev`, agent mode, and CI never require a key or the network.
- **Validate model output.** Parse every model response with the same Zod schema the UI
  trusts; treat a parse failure as an error. Never persist unvalidated drafts. For streaming
  generation, persist only the **final** validated object — mid-stream partials are display-only.
- **Require terminal stream success.** Generation and chat use shared client-safe Zod event schemas.
  Progressive events remain immediate and provisional; success requires exactly one `done`. Reject
  malformed or unknown events, duplicate/post-terminal events, and EOF without `done` or `error`.
  Commit completed client state only after `done`, and remove failed optimistic chat state.
- **Stay behind the server boundary.** Every AI surface — a remote function **or** a streaming
  `+server.ts` endpoint — validates and resolves `requireUser()` before calling AI services.
  Any persistence remains in an owner-scoped model or command after validation. Map a provider
  failure to a clean `503`; do not leak provider internals. Non-streaming mutations stay on
  remote functions; only streaming or binary input needs an endpoint.
- **Never auto-mutate from the model.** The chat only answers and suggests changes in prose;
  recipe writes happen only through the manual edit form (validated, owner-scoped commands). The
  chat has no edit tool.
- **Persist chat turns atomically.** Require a successful provider finish and non-empty assistant
  text, then insert the user and assistant messages in one transaction. Emit `done` only after the
  transaction commits. A failed live provider request remains a failure and never switches to mock.
- **Report caught unexpected failures.** When an AI endpoint catches a provider, structured-output,
  persistence, or programming exception to sanitize the client response, capture the original
  exception once with Sentry. Do not capture expected validation/auth/not-found/rate-limit paths and
  never attach prompts, messages, recipes, images, request data, or user-identifying context.
- **Bound chat cost.** The chat runs the cheaper `chatModel` with `maxOutputTokens`, a windowed
  history (only the last N turns sent), Zod input caps, and a byte-stable cacheable recipe prefix.
- **Keep the system prefix byte-stable.** `buildSystem()` must not interpolate anything
  dynamic (a date, the user) so it can later become a cacheable prompt prefix. Per-request /
  per-user context belongs in the USER snippets.
- **PHD is default guidance, not a hard rule.** Source PHD grounding from the reference data
  (not hardcoded prose); an explicit user request may override it. Excluded ingredients and dietary
  preference are hard constraints and are never overridden.
- **Prompt language is locale-driven, never hardcoded.** The "Respond in {language}" line comes
  from `AI_LANGUAGE_NAME[locale]` (`src/lib/i18n/locales.ts`); there is no fixed `LANGUAGE`
  constant. Endpoints resolve `locale = prefs?.language ?? locals.locale` (saved preference wins,
  request locale is the fallback) and thread it into `GenerateContext` / `buildChatSystem`.
  See ADR 0007.
- **Tooling:** `bun` / `bunx` only. Add SDKs with `bun add`.
