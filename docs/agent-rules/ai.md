# AI features

Guardrails for code that calls an LLM. Background and rationale: ADR
[`0006-ai-cooking-companion.md`](../decisions/0006-ai-cooking-companion.md).

## Where AI code lives

All model access lives behind `src/lib/server/ai/` (server-only — never import it from a
`.svelte` or client module). The split:

- `provider.ts` — **the only file that names a vendor.** Exports the model and `hasApiKey`.
- `client.ts` — the provider-neutral entry point (`generateObject` + Zod); mock fallback.
- `schema.ts` — the Zod schema: single source of truth for structured output *and* validation.
- `prompt.ts` — composable prompt **snippets**: static SYSTEM snippets (`buildSystem()`,
  frozen prefix + PHD grounding) and per-request USER snippets (`buildUser(ctx)`). Add/remove
  context by editing `SYSTEM_SNIPPETS` / `USER_SNIPPETS`; per-user context goes in the USER
  layer to keep the system prefix frozen.
- `reference.ts` / `data/` — the static planetary-health-diet grounding.
- `mock.ts` — offline drafts for agent mode.

## Rules

- **Provider-agnostic.** Use the Vercel AI SDK (`ai`) with a swappable adapter. Only
  `provider.ts` imports a provider package; everything else uses `generateObject` + a Zod
  schema. Make the model env-configurable (`AI_MODEL`). Switching vendors is a one-file change.
- **No network in agent mode.** Core paths must run with no API key: when `hasApiKey` is
  false, return mock output flagged `mock: true`. `bun run dev`, agent mode, and CI never
  require a key or the network.
- **Validate model output.** Parse every model response with the same Zod schema the UI
  trusts; treat a parse failure as an error. Never persist unvalidated drafts.
- **Stay behind the server boundary.** AI runs inside a remote function: validate →
  `requireUser()` → owner-scoped models → AI service → owner-scoped insert. Map a provider
  failure to a clean `503`; do not leak provider internals.
- **Keep the system prefix byte-stable.** `buildSystem()` must not interpolate anything
  dynamic (a date, the user) so it can later become a cacheable prompt prefix. Per-request /
  per-user context belongs in the USER snippets.
- **PHD is default guidance, not a hard rule.** Source PHD grounding from the reference data
  (not hardcoded prose); an explicit user request may override it. Allergies and dietary
  preference are hard constraints and are never overridden.
- **Tooling:** `bun` / `bunx` only. Add SDKs with `bun add`.
