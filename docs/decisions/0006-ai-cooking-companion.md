# ADR 0006: AI cooking companion — provider-agnostic recipe generation

## Status

Accepted

## Context

The roadmap's Current Priority is the cooking companion: generate planetary-health-diet
recipes from the user's intent, inventory, and preferences (see
`docs/plans/2026-06-05-cooking-companion-ai-recipe-generation.md`). This is the first
feature that calls an external LLM, so it needs recorded decisions on three contract-level
questions: how we depend on a model provider, how core development stays runnable without
that provider (AGENTS.md *Ask First* — agent mode must work without external SaaS), and how
we keep untrusted model output from entering the data model.

## Decision

**The AI dependency is provider-agnostic.** All model access goes through the Vercel AI SDK
(`ai` + a swappable adapter, currently `@ai-sdk/anthropic`) and lives behind one module,
`src/lib/server/ai/`. Exactly one file — `provider.ts` — names a vendor; everything else is
neutral (`generateObject` + a Zod schema). Switching providers is a one-file change
(`@ai-sdk/openai` → `openai(...)`) plus the env key. The default model is `claude-sonnet-4-6`,
overridable via `AI_MODEL`. This is a deliberate guard against single-vendor lock-in; the
acknowledged trade-off is that provider-specific extras (Anthropic prompt caching,
thinking/effort) are reachable but less first-class through the abstraction.

**A mock fallback keeps every runtime profile offline-capable.** When no `ANTHROPIC_API_KEY`
is set, the service returns canned-but-plausible drafts (`mock.ts`) and flags them
(`mock: true`) so the UI shows a "Demo recipes" badge. `bun run dev`, agent mode, and CI run
end-to-end with no network and no key; live generation is opt-in via the env key. The
data-access and ownership behaviour is identical across profiles — only model-generated vs.
canned recipes differ.

**Model output is validated against the same schema the UI trusts.** `schema.ts` is the
single source of truth: it drives the structured output *and* validates what comes back
(`generateObject` enforces it; a parse failure is treated as an error, not persisted). We do
not trust raw model output. A provider failure surfaces from the remote function as a clean
`503` — provider internals never leak to the client.

**The prompt is composable, and PHD is default guidance — not a hard rule.** The prompt is
assembled from named, optional **snippets** (`prompt.ts`) split across two layers: static
SYSTEM snippets (role + the PHD reference) that keep `buildSystem()` byte-stable/cacheable,
and per-request USER snippets (intent, inventory, preferences, free-text, rules). Context can
be plugged in or out by editing those arrays — the extension point for future per-user
grounding (e.g. a personal cookbook / favourites) is a USER snippet, so the system prefix
stays frozen. The planetary health diet is the **default guidance** an explicit free-text
request may override; **allergies and dietary preference remain hard constraints** (safety /
the user's standing setting), never overridden.

**No schema change.** A generated recipe is an ordinary owner-scoped `Recipe` row (+
`RecipeIngredient` children) created through the existing path (ADR 0005), persisted in a
transaction so a generation lands completely or not at all. It appears in the catalog and
detail view for free.

**MVP exclusions (owner decision).** Out of scope this iteration: per-user cost caps / AI
usage logging, weekly PHD tracking, per-recipe PHD estimates, substitution, conversation,
meal planning, shopping lists, localized prompts. Recipes auto-save and are read-only today
(no delete) — recipe deletion/management is the recommended next step.

## Hard Principles

- Only `src/lib/server/ai/provider.ts` names a model vendor; the rest of the app is
  provider-neutral (`generateObject` + Zod).
- Core development must run with no API key: no key → mock drafts, flagged `mock: true`.
- Validate model output with the same Zod schema the UI consumes; never persist unvalidated
  drafts.
- The model call lives behind the same server boundary as every other mutation (remote
  function → `requireUser()` → owner-scoped models); a provider error maps to `503`.
- AI-generated recipes are ordinary `Recipe` rows — no AI-specific schema.
- The prompt is built from optional snippets; PHD grounding is sourced from the reference
  data (not hardcoded prose), and is guidance an explicit request may override — but allergy
  and dietary constraints are never overridden.

## Notes

- Env: `ANTHROPIC_API_KEY` (optional; enables live generation) and `AI_MODEL` (optional
  model override). Both are documented in `.env.example`.
- Where AI code lives and its rules: `docs/agent-rules/ai.md`.
- Recipes-per-generation (3), English output, and intent enum
  (`use_inventory` / `budget` / `explore`) are product choices captured in the plan and the
  shared `src/lib/schemas/cook.ts`.

## Open Change Points

- **Cost controls** (per-user cap, usage log) — add when live spend is real; the natural
  home is a guard in the remote function plus an `AiUsageLog` model.
- **Prompt caching** — when cost matters, add Anthropic `cacheControl` on the frozen system
  prefix (`buildSystem()` is already byte-stable for this).
- **Per-user grounding** — a user's saved/favourite recipes (a personal cookbook) as an extra
  prompt snippet for more personal suggestions. Deferred; the snippet plug-in point exists in
  `prompt.ts` (`USER_SNIPPETS`).
- **Epicure ingredient embeddings** (arXiv 2605.22391) — a deferred substitution enhancement,
  gated on an ingredient-coverage check, not on hardware. See the plan's outlook.
