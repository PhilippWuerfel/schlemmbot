# schlemmbot — Cooking Companion (AI recipe generation)

**Status:** ✅ Implemented (2026-06-07; planned 2026-06-05). Follows
[`2026-06-04-mvp-data-models-and-ux-foundation.md`](./2026-06-04-mvp-data-models-and-ux-foundation.md)
and [`2026-06-05-account-deletion-and-user-fk.md`](./2026-06-05-account-deletion-and-user-fk.md).
Delivers the roadmap's **Current Priority**. Learning notes will go to
[`../learning/cooking-companion.md`](../learning/cooking-companion.md).

**Date:** 2026-06-05

**Goal:** turn the **Cook** tab from a placeholder into the first real AI feature —
generate planetary-health-diet-aligned recipes from the user's intent, inventory, and
preferences; persist them; show them. **MVP scope: core need-to-haves only.**

1. A **provider-agnostic** server-side AI service (Vercel AI SDK) that turns inventory +
   preferences + intent into structured recipes, grounded in a static **PHD reference**.
2. The **Cook** tab: pick an intent, generate, see three recipes, open the existing recipe
   detail view.
3. An **agent-mode mock fallback** so development never needs the network or a key.

A prototype exists at `../../../planetary-health-diet/` (FastAPI/Python). This plan
**borrows its good ideas and deliberately rejects several of its shortcuts** — see
*Lessons from the prototype*.

> **Scope discipline (owner, 2026-06-05):** MVP = core features only. **No** cost cap, **no**
> weekly PHD tracking, **no** per-recipe PHD estimate, **no** substitution / conversation /
> meal-planning / shopping lists. Those are nice-to-haves and live in *Out of scope*.

---

## Audience & how to read this

The owner is a **Python/Django developer learning Svelte + SvelteKit + Prisma Next**.
Every phase states **why** before **how**, with a Django analogy where one helps. Same
legend as prior plans:

- 🤖 = Claude does it (mechanical / config / intricate scaffolding / the *first* example of a pattern)
- 🙋 = owner does it (the learning reps — Svelte/SvelteKit; or "run it and observe")

No teaching comments land in the code — explanations are collected in the learning doc.

---

## Why now

The MVP foundation shipped the 4-tab shell with the **Cook** tab as an explicit
placeholder, and the roadmap names *"cooking companion: AI recipe generation"* as the
**single Current Priority**. Recipe storage (`Recipe` + `RecipeIngredient`), preferences
(`UserPreferences`), and inventory (`InventoryItem`) all already exist and are
owner-scoped. The companion is the feature those models were built to feed.

### The constraint that *isn't* — VPS specs vs. API cost

The deployment target (6 vCore / 8 GB RAM / 240 GB SSD) shaped how we think about the
*database* and the *Node server*, but it is **almost irrelevant to the AI feature**: the
model runs on the provider's infrastructure, not the VPS. 8 GB comfortably holds Postgres +
the SvelteKit server; recipe generation is one outbound HTTPS call. *Django analogy:* like
calling Stripe — your box doesn't get bigger because you process payments. (We are
deferring spend controls for the MVP, so cost is noted, not yet engineered.)

---

## Lessons from the prototype — reuse vs. reject

The Python prototype (`services/api/app/services/cook.py`, `ai.py`, `phd.py`,
`reference_data.py`) is a useful map. Read it critically.

**Reuse (good bones):**

| Prototype idea | Why we keep it |
|---|---|
| **Static PHD reference data** (`data/phd-reference-values.json`: 15 EAT-Lancet food groups + g/day targets, citation) | This grounding is what makes us a *planetary-health* companion, not "ChatGPT, give me a recipe." It is the **core differentiator** — a need-to-have. Copy it in as a versioned asset. |
| **Service layering** (`ai.py` separate from `cook.py`) | Maps to a new `src/lib/server/ai/` + the existing `src/lib/server/models/`. Keeps the remote function thin. |
| **Mock fallback when no API key** (`base-recipes.json`) | Load-bearing for **agent mode** (Ask First #1) — a need-to-have, not a feature. |
| **Intent-driven prompt** (use-inventory / budget / explore) | Good UX primitive; tiny enum. |

**Reject (prototype shortcuts we will not copy):**

| Prototype shortcut | Why we reject it / what we do instead |
|---|---|
| **Hallucinated PHD numbers presented as fact** (`phd_food_group_grams` summed into a confident "weekly status"). | For a health app, the most dangerous shortcut. **No PHD tracking and no per-recipe PHD estimate this iteration** (owner decision). |
| **Single-vendor lock-in** (hard-coded Anthropic SDK). | **Provider-agnostic via the Vercel AI SDK** (owner decision) — swap providers by changing one adapter + env var. See Phase 2. |
| **Deprecated model** `claude-sonnet-4-20250514` (retires **2026-06-15**). | Use a current model id, configured by env. |
| **Tool-use hack** to force JSON (`suggest_recipes` tool). | Use the AI SDK's **`generateObject` + a Zod schema** — first-class structured output, validated, fits our Zod-everywhere pattern. |
| **No validation** of model output. | Validate with the **same Zod schema** the UI trusts; the SDK enforces it and we treat a parse failure as an error. |
| **Scope sprawl** (suggest + substitute + Q&A + meal-plan + seasonality). | Ship **generation only**. Everything else is deferred. |

---

## Decisions — all resolved (owner, 2026-06-05), plan is executable end-to-end

| Topic | Decision |
|---|---|
| **External AI dependency** (AGENTS.md *Ask First*) | **Signed off.** AI runs via an external provider (Vercel AI SDK); a **mock-fallback** activates whenever no API key is set, so `bun run dev` / agent-mode work offline. Live generation is opt-in via the env key. Changes nothing about auth/ownership across profiles — only model-generated vs. canned recipes. |
| **Vendor** | Provider-agnostic via the Vercel AI SDK; only `provider.ts` names a vendor. |
| **Default model** | `claude-sonnet-4-6`, overridable via `AI_MODEL`. |
| **Recipe handling** | **Auto-save**: each generation persists 3 `Recipe` rows immediately; cards link to the existing detail view; they also appear in the Recipes tab. |
| **Recipes per generation** | **3.** |
| **Language** | Generated recipes are in **English** (matches the current EN UI). Hard-wired in the prompt for the MVP; structured so a later locale switch can hook in. |
| **Cost cap / PHD estimate / schema change** | **None** for the MVP. An AI recipe is an ordinary `Recipe` row → **no migration**. |

> ⚠️ **Known consequence of auto-save (flagged):** recipes are currently **read-only — there
> is no delete**. Auto-saving every generation means the Recipes catalog will accumulate
> recipes the user didn't want, with no way to remove them. This is acceptable to *ship* the
> MVP, but **recipe deletion/management becomes the natural next need-to-have** right after.
> Tracked in *Out of scope* — recommend doing it soon.

---

## Mental model — what changes and what doesn't

```txt
Browser (Cook tab, .svelte)  — pick intent + optional free-text prompt
  → remote function  generateRecipes  (command, $app/server)   ← submit-and-stay
    → requireUser()                                            ← session (Better Auth)
    → cook service:
        load inventory + preferences (owner-scoped models)
        build prompt: [stable PHD system prompt] + [volatile: inventory, prefs, intent]
        AI service .generateRecipes(...)
          ├─ key set?  → Vercel AI SDK generateObject(model, recipeDraftsSchema, ...)
          └─ no key    → mockRecipes()   ← agent-mode fallback
        (output already validated against recipeDraftsSchema)
        persist as Recipe rows for this user
    → query  listRecipes().refresh()  /  return new recipe ids
  → UI shows 3 cards → click → existing recipe detail route
```

**Unchanged:** owner-scoping (`owner-scope.ts`, `.where({ id, userId })`), the
server-boundary rules (no DB from the browser), session resolution in `hooks.server.ts`.
The AI call lives **behind** the same boundary as every other mutation. *Django analogy:*
the remote function is a thin DRF view — validate, check the user, call a service, return
serialized data; the "service" just happens to call an LLM before the ORM.

**No schema change.** Generated recipes are ordinary `Recipe` rows (with their
`RecipeIngredient` children) created through the existing path — they appear in the catalog
and detail view for free.

---

## How the feature works & looks (the spec the phases build to)

### The user story

> *On the **Cook** tab, the user picks an **intent**, optionally types a free-text wish,
> and taps **Generate**. After a few seconds, three planetary-health-diet recipes appear as
> cards, tailored to what's in their inventory and their preferences. The recipes are saved
> automatically and are also browsable (and openable in full detail) from the **Recipes**
> tab.*

### Inputs the user gives

| Control | Behavior |
|---|---|
| **Intent** (3 chips, pick one) | `Use my inventory` (prioritise what they already have) · `Budget-friendly` (cheap, common staples) · `Explore something new` (less constrained, discovery). Default selection: `Use my inventory`. |
| **Free-text wish** (optional) | A bounded text input (≤ 500 chars), e.g. *"something with lentils, no oven"*. Empty is fine. |
| **Generate** (button) | Fires the request. Disabled while a request is in flight. |

### What the server does with it (per generation)

1. Loads the user's **inventory** and **preferences** (owner-scoped).
2. Builds the prompt:
   - **System (frozen):** the cooking-assistant role + the **PHD reference** (15 EAT-Lancet
     food groups + g/day). Instruction to favour plant-forward, planetary-health-aligned
     dishes.
   - **User (volatile):** the chosen intent, the inventory list, the preferences, and the
     free-text wish. Plus the fixed rules: **respond in English**, return **exactly 3**
     recipes, **honour excluded ingredients and dietary preference** (hard constraints), **scale
     servings to `householdSize`**, and **respect the `timeBudget`** preference.
3. Calls the model via `generateObject` (or the **mock** if no key) → 3 schema-validated
   drafts.
4. **Persists** them as 3 `Recipe` rows (+ ingredients) owned by the user.
5. Returns the 3 recipes to the tab.

### What the user sees back

Three **result cards** (reusing the existing recipe card): title, one-line summary, prep
time, and a few key ingredients. Tapping a card opens the **existing recipe detail route**
(ingredients + steps). Because they're auto-saved, the same three now also show in the
**Recipes** tab.

### States that must be handled

| State | UX |
|---|---|
| **Loading** (several seconds) | Button shows a spinner + disabled; render 3 skeleton cards with a line like *"Generating 3 recipes… this can take a few seconds."* |
| **Empty inventory** | Still works. For `Use my inventory` with nothing in stock, the model leans on pantry staples; show a subtle hint: *"Add items to your Inventory for more tailored results."* |
| **No preferences set** | Generate without constraints; subtle nudge to set preferences for better results. |
| **Provider error / outage** | Inline error: *"Recipe generation is temporarily unavailable. Please try again."* (HTTP 503). Keep any previously shown results. |
| **Mock mode** (dev/agent, no key) | A small badge on results: *"Demo recipes (no AI key)"* so it's never mistaken for live output. |

### Look — Cook tab (shadcn-svelte, mobile-first)

```txt
DESKTOP (≥ 1280px)                              MOBILE (375px)
┌───────────────────────────────────────────┐  ┌──────────────────────┐
│ Cook                                        │  │ Cook                 │
│                                             │  │                      │
│ What are you in the mood for?               │  │ In the mood for?     │
│ ( Use my inventory ) ( Budget ) ( Explore ) │  │ [Use inventory ▾]    │
│                                             │  │                      │
│ ┌─────────────────────────────┐ ┌────────┐ │  │ ┌──────────────────┐ │
│ │ e.g. something with lentils… │ │Generate│ │  │ │ e.g. lentils…    │ │
│ └─────────────────────────────┘ └────────┘ │  │ └──────────────────┘ │
│                                             │  │ [    Generate     ]  │
│  ┌── Recipe 1 ──┐ ┌── Recipe 2 ──┐ ┌─ 3 ─┐ │  │                      │
│  │ Title        │ │ Title        │ │ ... │ │  │  ┌── Recipe 1 ──┐    │
│  │ summary…     │ │ summary…     │ │     │ │  │  │ Title        │    │
│  │ ⏱ 25 min     │ │ ⏱ 40 min     │ │     │ │  │  │ summary…     │    │
│  │ lentils,rice │ │ beans, …     │ │     │ │  │  │ ⏱ 25 min     │    │
│  │      [Open →]│ │      [Open →]│ │     │ │  │  │     [Open →] │    │
│  └──────────────┘ └──────────────┘ └─────┘ │  │  └──────────────┘    │
│                                             │  │  ┌── Recipe 2 ──┐    │
│  (these are saved to your Recipes tab)      │  │  │ …            │ ⋮  │
└───────────────────────────────────────────┘  └──────────────────────┘
```

Verify both viewports per `responsive-ui.md`. The result cards are the **same component**
as the Recipes-tab cards (no new card design), and "Open" goes to the **existing** detail
route — so visually the companion feels continuous with the rest of the app.

---

## Phase 1 — PHD reference foundation 🤖

**Why:** the static EAT-Lancet food-group data is what makes generated recipes *planetary
health* recipes — the core differentiator. It must be deterministic and in-repo.

**How.**
- Copy `planetary-health-diet/data/phd-reference-values.json` into
  `src/lib/server/ai/data/phd-reference-values.json` (keep the EAT-Lancet citation).
- `src/lib/server/ai/reference.ts`: load it **once at module init** (top-level `const`),
  export a `phdSummary` string (the 15 groups + g/day) for the prompt.
  *Django analogy:* a module-level constant loaded at import — not re-read per request.

**Risk to watch:** keep `phdSummary` **byte-stable** so it stays a cacheable prompt prefix
(see Phase 2 note); never interpolate anything dynamic (a date, the user) into it.

---

## Phase 2 — AI service (provider-agnostic, Vercel AI SDK) 🤖  — *needs Ask First sign-off*

**Why:** isolate every AI concern (SDK, provider, model, structured output, mock fallback)
behind one module so the rest of the app only sees `Promise<RecipeDraft[]>` — and so the
**provider is swappable** (owner's vendor-independence requirement).

**How.** `bun add ai @ai-sdk/anthropic zod`. Create `src/lib/server/ai/`:

- **`schema.ts`** — the Zod schema for a generated recipe (`title`, `summary`, `servings`,
  `prepMinutes`, ingredients `[{name, amount, unit}]`, `steps[]`). **Single source of
  truth**: it drives the structured output *and* the validation of what comes back.
- **`prompt.ts`** — `buildSystem()` returns the **frozen** prefix (role + `phdSummary`);
  `buildUser(inventory, prefs, intent, freeText)` returns the **volatile** part. The fixed
  rules belong here (see the spec above): **respond in English**, return **exactly 3**
  recipes, **honour excluded ingredients and dietary preference** as hard constraints, **scale servings
  to `householdSize`**, **respect `timeBudget`**. Keep the English instruction in one place
  so a later locale switch is a one-liner.
- **`provider.ts`** — the one place that names a vendor; everything else is vendor-neutral:

```ts
import { anthropic } from '@ai-sdk/anthropic';
import { env } from '$env/dynamic/private';

// Swap vendor here: change this import + module (e.g. @ai-sdk/openai → openai(...)).
// The rest of the app never imports a provider package.
export const recipeModel = anthropic(env.AI_MODEL ?? 'claude-sonnet-4-6');
export const hasApiKey = Boolean(env.ANTHROPIC_API_KEY);
```

- **`client.ts`** — the actual call, fully provider-agnostic:

```ts
import { generateObject } from 'ai';
import { recipeDraftsSchema } from './schema';
import { buildSystem, buildUser } from './prompt';
import { recipeModel, hasApiKey } from './provider';
import { mockRecipes } from './mock';

export async function generateRecipes(ctx: GenerateContext): Promise<GenerateResult> {
  if (!hasApiKey) return { recipes: mockRecipes(ctx), mock: true };   // agent-mode fallback

  const { object } = await generateObject({
    model: recipeModel,
    schema: recipeDraftsSchema,                     // SDK validates against it
    system: buildSystem(),
    prompt: buildUser(ctx)
  });
  return { recipes: object.recipes, mock: false };
}
// GenerateResult = { recipes: RecipeDraft[]; mock: boolean } — the `mock` flag drives the
// UI's "Demo recipes" badge.
```

Why these choices (from the current AI SDK + Claude API references, not memory):
- **Vercel AI SDK `generateObject` + Zod** — provider-agnostic structured output; the model
  is just `anthropic('claude-sonnet-4-6')` and switching to OpenAI/Mistral/Google is a
  one-line change in `provider.ts`. Replaces the prototype's tool-use hack and returns a
  schema-validated object.
- **`AI_MODEL` env** — swap model without code change; default `claude-sonnet-4-6`
  (best speed/cost for generation; Opus 4.8 selectable).
- **Trade-off (acknowledged):** provider-specific extras (Anthropic prompt caching via
  `providerOptions.anthropic.cacheControl`, adaptive thinking/effort) are reachable but
  less first-class through the abstraction. Acceptable for the MVP; revisit only if cost
  becomes real (then add caching on the frozen system prefix).

**Mock** (`mock.ts`): return **3** plausible English drafts derived from the inventory.
Combined with the `mock: true` flag, the UI shows a "Demo recipes" badge. Keeps
`bun run dev` fully offline.

**Risk to watch:** an external call inside the request path — wrap it so a provider outage
surfaces as a clean error to Phase 3, not an unhandled 500.

---

## Phase 3 — Remote function (the thin boundary) 🤖

**Why:** the Cook tab stays put after generating (submit-and-stay) → a **remote function
`command`**, not a form action (consistent with inventory CRUD and ADR 0004).

**How.** `src/lib/remote-functions/cook.remote.ts`:

```ts
export const generateRecipes = command(generateInput, async (input) => {
  const userId = requireUser().id;

  const prefs = await preferences.getForUser(userId);
  const items = await inventory.listForUser(userId);

  let result;
  try {
    result = await ai.generateRecipes({ input, prefs, inventory: items });
  } catch {
    error(503, 'Recipe generation is temporarily unavailable. Please try again.');
  }

  const recipes = await recipe.createAiRecipesForUser(userId, result.recipes);
  return { recipes, mock: result.mock };   // owner-scoped insert; mock drives the UI badge
});
```

- `generateInput` Zod schema in `src/lib/schemas/cook.ts`:
  `{ intent: enum(['use_inventory','budget','explore']), prompt?: string (bounded) }`.
- `recipe.createAiRecipesForUser(userId, drafts)` in `src/lib/server/models/recipe.ts`
  inserts `Recipe` + `RecipeIngredient` rows via the existing creation path.
- Thin handler: validate → session → service → persist. No cost guard (deferred).

**Risk to watch:** map the AI service's failure to a 503; don't leak provider internals.

---

## Phase 4 — Cook tab UI 🙋 (Claude scaffolds the first version)

**Why:** the learning rep — Svelte 5 runes + a remote-function `command` + loading/error
states.

**How.** Build to the *How it works & looks* spec above. `src/routes/(app)/cook/+page.svelte`:
- Intent selector (3 chips, default `Use my inventory`) + optional free-text `Input`
  (≤ 500 chars) + a **Generate** button (disabled while in flight).
- On submit: call `generateRecipes(...)`; render the **loading** state (spinner + 3 skeleton
  cards + the "Generating…" line), then the 3 result cards (reuse the recipe card; "Open" →
  existing detail route).
- Handle the documented states: **provider error → inline 503 message** (keep prior
  results), **empty-inventory hint**, **no-preferences nudge**, and the **"Demo recipes"
  badge** when the service ran in mock mode (the service returns a `mock: true` flag).

🙋 wire the runes + `command` call yourself; 🤖 provides a reference scaffold and the card
reuse. Verify mobile (375px) + desktop (1280px) per `responsive-ui.md`.

**Risk to watch:** don't block the whole tab on the request; keep prior results visible.

---

## Phase 5 — Tests 🤖

Per `testing.md` / AGENTS.md (protected feature → unauth + wrong-input + the boundary):

1. **AI service unit (no network):** no API key → `generateRecipes` returns mock drafts
   that pass `recipeDraftsSchema`. Proves the agent-mode contract.
2. **Schema validation:** a malformed draft fails `recipeDraftsSchema` (we don't trust raw
   model output).
3. **Ownership/cascade (DB test):** generated `Recipe` rows are owner-scoped; deleting the
   user cascades them (covered by the existing FK-cascade test — extend if needed).
4. **Remote function — unauthenticated:** no `locals.user` → 401, no call.
5. **Remote function — provider failure:** AI service throws → 503, nothing persisted.

Mock the AI SDK in tests; never hit a live provider in CI.

---

## Phase 6 — Docs & governance 🤖

- **New ADR** `000X-ai-cooking-companion.md`: the **provider-agnostic** AI dependency and
  why (vendor independence); the mock-fallback contract across runtime profiles; the
  structured-output choice; and the explicit MVP exclusions (no cost cap, no PHD tracking).
- Short `docs/agent-rules/ai.md`: where AI code lives, the no-network-in-agent-mode rule,
  the validate-model-output rule, the "only `provider.ts` names a vendor" rule.
- `.env.example`: `ANTHROPIC_API_KEY` (optional, enables live generation) and `AI_MODEL`
  (optional override).
- Roadmap: move *AI recipe generation* from Current Priority → Shipped.
- `docs/learning/cooking-companion.md`: remote-function-as-DRF-view, structured outputs,
  provider-agnostic design, why validate model output — with the Django analogies above.
- `bun run docs:check`.

---

## Out of scope (deferred — explicitly not in this MVP)

Per the owner's need-to-haves-only steer:

- **Recipe deletion / management** — *strongly recommended as the very next step.* Auto-save
  (above) fills the catalog with no way to prune; a minimal owner-scoped delete on `Recipe`
  (with `RecipeIngredient` cascade — already in place) closes that gap. Small; only out
  because it's adjacent to recipe CRUD rather than the AI feature itself.
- **Cost cap / per-user rate limit and AI usage logging** — nice-to-have; add when spend is
  real (an `AiUsageLog` model + a count-before-call guard in the remote function).
- **Per-recipe PHD estimate** and **weekly PHD tracking / dashboard** — deliberately out;
  would surface estimated numbers as if measured.
- **Origin tagging** of AI vs. manual recipes (`source` field) — only if a UX need appears.
- **Ingredient substitution** & **per-recipe conversation** — Near-Term; needs a
  conversation/message model. Separate plan.
- **Prompt caching, seasonality, meal planning, shopping lists, localized prompts** — later.
- **Epicure ingredient embeddings** — see the outlook below.

---

## Outlook — Epicure ingredient embeddings (flagged, not planned)

Triggered by arXiv **2605.22391** — *"Epicure: Navigating the Emergent Geometry of Food
Ingredient Embeddings"* (Radzikowski & Chen, May 2026, CC BY 4.0). It publishes ingredient
**embeddings**: 1,790 normalised ingredients as vectors (trained on 4.14M multilingual
recipes), plus a flavour-compound variant from FlavorDB.

**Where it could fit later:** deterministic **substitution candidates** (vector neighbours)
and **ingredient normalisation** — i.e. the deferred substitution feature, made less
purely-LLM.

**Why it is *not* in this plan (be critical):**
- **Nothing to integrate into yet.** Substitution doesn't exist; the companion does the job
  LLM-only first, exactly as the prototype proves works.
- **Wrong axis for our mission.** Embeddings encode *culinary* similarity, **not**
  sustainability/PHD. A nearest neighbour is "tastes similar," not "greener" — our value
  needs a PHD layer on top regardless.
- **VPS is a non-issue; coverage is the real gate.** Inference is a tiny lookup + cosine
  similarity (~MBs, microseconds — could be precomputed into a Prisma table). The K.O.
  criterion is **coverage**: do the 1,790 canonical ingredients map onto a German user's
  real inventory? Unknown until measured.

**Decision gate (when substitution is on the table):** (1) pull the ancillary CSVs, check
dimensionality + substitution quality; (2) map our ingredient vocabulary onto the 1,790
canonical entries and **measure coverage** — that number, not the hardware, decides;
(3) only if coverage holds, precompute top-N substitutes → Prisma table → behind the
existing server boundary, with the PHD layer choosing the *better* swap. Until then: a
spike, not a commitment.

---

## Pre-land checklist

- [x] Ask First item signed off (external AI dependency + agent-mode mock contract)
- [x] `bun run check` — 0 errors
- [x] `bun test` — AI mock, schema-validation, ownership/cascade, unauth, provider-failure (36 pass)
- [ ] In-browser (375px + 1280px): generate with **no key** (mock), then with a key (live);
      confirm loading + 503 error states *(not yet run)*
- [~] Provider swap sanity: only `provider.ts` + `AI_MODEL` name the vendor (architecture
      verified; not exercised against a second live provider)
- [x] ADR added; `ai.md` + roadmap updated; `.env.example` documented; `bun run docs:check`
- [x] learning notes added
