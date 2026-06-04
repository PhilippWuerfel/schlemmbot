# schlemmbot — agent setup + dev foundation (phd-webdev-base adoption, round 2)

**Status:** 🚧 Active — supersedes the deferred items in
[`archive/2026-06-03-webdev-base-adoption.md`](./archive/2026-06-03-webdev-base-adoption.md).

**Date:** 2026-06-04

**Goal:** finish adopting `../phd-webdev-base`'s **agent setup** (skills + the full
agent-rules / workflows / product / specs doc system + multi-agent config) and close
the **leftovers + Phase 5** (basic Better Auth), so that afterwards we have a solid,
truthful foundation to build the MVP on.

**schlemmbot is a web-only app** (the pivot away from Expo), optimized for
**mobile-web and desktop-web** — responsive, no native targets. Keep that lens on UI
later; it doesn't change this phase's agent/docs work.

**Approach (unchanged):** incremental, learn-by-doing. The owner is a Python/Django dev
learning Svelte + SvelteKit. Each step states **why** before **how**. Hybrid build:

- 🤖 = Claude does it (mechanical / config / intricate scaffolding)
- 🙋 = owner does it (the learning reps — mostly Svelte/SvelteKit; or "run it and observe")

Once the owner has a pattern, Claude takes over the rest of that increment.

---

## The core problem this phase solves

schlemmbot's `AGENTS.md`, `architecture.md`, `golden-rules.md`, `database.md`, and ADRs
0001–0003 are **byte-for-byte copies** of the base. They already *route to* a whole
system — skills, ~17 rule docs, workflows, product docs, ADR 0004, the `docs:check`
script — **that doesn't exist here yet**. The entrypoint promises a map whose
destinations are missing (dangling links).

**Insight that shapes the plan:** the fix is to **make the referenced files exist**, not
to edit the core. Because we're *keeping* multi-agent and *wiring* worktrees, nearly
every dangling link resolves just by bringing the file it points at. The copied-in core
needs almost no edits.

---

## Decisions locked (2026-06-04 session)

| # | Decision | Consequence |
|---|----------|-------------|
| 1 | Install/maintain skills via **`bun run prisma-next:update`** (version-matched, CLI-driven) — **not** copy-paste | Skills track the installed lib version; land in shared `.agents/skills/` |
| 2 | Bring the full "how" doc set **as-is** (self-contained, no consolidation now) | Lower churn; DRY/structure candidates collected in *To revisit later* |
| 3 | **Keep full multi-agent setup** (OpenCode/Cursor/Codex/Claude + `docs:check`) | Port configs; `bun run docs:check` must pass |
| 4 | **Wire worktrees now** (`db:agent`, `agent-db.mjs`, `worktrees.md`, `test:db`) | Pairs with multi-agent; core needs no de-referencing |
| 5 | Auth = **email+password only, via form actions**; passkeys deferred | Smallest path to a real logged-in user; tracked in `deferred-rules` |

**Doc philosophy (why "as-is", not "DRY-merged"):** for *agent* docs the target is
**context economy** — an agent should load the fewest, most *self-contained* docs for a
task. A cross-reference doesn't shrink context (following it loads another file; not
following it loses info), and a single mega-rule bloats every task with irrelevant
items. So small, self-contained, per-topic docs — with short repeated invariants — beat
aggressive de-duplication. Genuine near-clones are noted in *To revisit later*.

**Already created this session:** `scripts/update-prisma-next.mjs` +
`package.json` → `"prisma-next:update"`. Phase A just runs it.

---

## Phase A — Agent skills 🙋 run it (you: learn what a skill is)

**Why:** Skills are vendor-neutral, on-demand how-to docs any agent loads when a task
matches. The prisma-next family encodes the ORM mental model so agents don't guess the
contract/query API; the shadcn skill encodes the `bunx shadcn-svelte add` + compose
workflow. They live in the shared `.agents/skills/` (not agent-private — `docs:check`
enforces this). We install them **at the installed lib version** via the CLI, so
guidance never drifts from the runtime.

**Do (🙋, ~2 min, watch it work):**
```bash
bun run prisma-next:update
```
This bumps the Prisma Next packages, registers the prisma-next family + `upgrade` skill
into `.agents/skills/`, writes `skills-lock.json`, re-emits the contract, and typechecks.

**Then bring the two static pieces the installer doesn't create (🤖):**
- `shadcn-svelte` skill → copy `../phd-webdev-base/.agents/skills/shadcn-svelte/` and add
  it to `.agents/skills/README.md` (the prisma installer only manages prisma-next skills).
- `prisma-next.md` root reference doc → copy from base (carries the repo's bun-mapping
  addendum); `AGENTS.md` + the skills README link it.

**🙋 You (5-min learning rep):** open `.agents/skills/prisma-next/SKILL.md` and
`.agents/skills/README.md`. Notice the structure + the "always use Bun" note. That's the
whole skill format — you now know how Claude discovers and loads these.

**Verify:** `ls .agents/skills` shows the families + `shadcn-svelte`; `skills-lock.json`
exists; `git status` shows the version bump.

---

## Phase B — Agent docs (bring as-is) 🤖 (you: own the product docs)

Bring the doc system. Files first, then the one small core edit, then verify multi-agent.

### B1 — Rule docs 🤖
**Why:** these are the "how" guardrails agents follow while building the MVP.
**Do:** copy from `../phd-webdev-base/docs/agent-rules/` **verbatim** (self-contained):
`agent-behavior`, `typescript-safety`, `auth-security`, `sveltekit-boundaries`,
`remote-functions`, `frontend-architecture`, `svelte`, `ui-composition`, `shadcn-svelte`,
`svelte-standards`, `testing`, `git-workflow`, `documentation-governance`,
`multi-agent-compatibility`. (`golden-rules` + `database` already present — leave.)
**Verify:** every link target in `golden-rules.md` now resolves.

### B2 — Rule index + workflows + specs + deferred ledger 🤖
**Do:**
- Copy `docs/agent-rules/README.md`.
- Copy `docs/agent-workflows/README.md` + `review.md` + `worktrees.md` (worktrees stays).
- Copy `docs/specs/README.md`.
- Copy `docs/agent-workflows/deferred-rules.md` and **rewrite its rows to schlemmbot's
  reality** (factual accuracy, not trimming): drop "Docker compose for dev" (already
  committed); the "Better Auth adapter guide" row graduates in Phase D; **add** a
  "Passkeys" row (deferred per decision #5). Keep migrations/e2e/deploy/storage/icons.
**Verify:** `docs/agent-workflows/` + `docs/specs/` resolve from `AGENTS.md`.

### B3 — Product docs 🙋 (your domain knowledge)
**Why:** `architecture.md` + `documentation-governance.md`'s sync checklist reference
`docs/product/tech-stack.md`; it's missing. The stack facts are yours to confirm.
**Do (🤖):** copy `docs/product/tech-stack.md` + `roadmap.md` as scaffolds.
**🙋 You:** edit `tech-stack.md` for schlemmbot (mark passkeys *planned, deferred*;
confirm web-only/responsive). Fill `roadmap.md`'s Current/Near-term with the MVP intent
in your words. (Ownership rep; near-zero Svelte.)
**Verify:** no stale `TBD` you actually have an answer for.

### B4 — App docs 🤖
**Do:** copy `docs/app/README.md` + `app/shadcn-svelte.md`; align "First run" to
schlemmbot's actual scripts.

### B5 — Multi-agent config (decision #3) 🤖
**Why:** keeps all four tools on one canonical `AGENTS.md` with thin pointers — the
machinery is itself a duplication guard.
**Do:** copy + adapt:
- `opencode.json` (instructions globs → schlemmbot's `docs/`)
- `.cursor/rules/agents.mdc` + `.cursor/commands/review.md`
- `.opencode/command/review.md`
- `.gitattributes` (mark generated `src/prisma/*`)
- `scripts/check-multi-agent-docs.mjs`; add `"docs:check": "bun scripts/check-multi-agent-docs.mjs"`
- `CLAUDE.md` already points at `AGENTS.md` ✓ (no change)
**Verify:** `bun run docs:check` **passes**.

### B6 — The one core edit 🤖
**Do:** in `AGENTS.md`, repoint the stale `2026-06-01-agent-docs-adoption-plan.md` link
to this plan; align the `db:docker` line to schlemmbot's actual `docker compose up -d db`.
(architecture / golden-rules / database need **no** edits — their links now resolve.)
**Verify:** no dangling links anywhere (`bun run docs:check` + a manual scan).

---

## Phase C — Scripts + gaps 🤖 (you: run them once)

**Why:** `testing.md`/`git-workflow.md` reference `test:db`; worktrees needs `db:agent`.
**Do:** in `package.json` add:
- `"test:db": "bun test prisma-next"`
- `"db:agent": "bun scripts/agent-db.mjs"` (copy `scripts/agent-db.mjs` from base)

Keep schlemmbot's existing `"db:docker": "docker compose up -d db"` (don't regress to the
base's hint script).

**🙋 You (90-sec rep, see the runtime profiles work):**
```bash
bun run db:agent      # starts an isolated prisma dev, prints a DATABASE_URL
bun run docs:check    # "Multi-agent docs check passed."
```
**Verify:** `db:agent` prints a `postgresql://…` URL; `docs:check` passes.

> After Phase C: **agent setup complete and truthful.** Good commit point.

---

## Phase D — Better Auth, basic 🙋 (the SvelteKit learning phase)

**Reality check:** auth is **not a port** — the base has zero auth code (no `better-auth`
dep; `hooks.server.ts` only connects the DB). We build it here, guided by **ADR 0004** +
`auth-security.md`. Scope: **email+password, form actions, minimal UI.** Passkeys, email
verification, polished UX deferred. Richest SvelteKit learning, so the reps are yours;
Claude scaffolds the intricate adapter. Backend-foundation-first ordering:

### D1 — Auth tables in the contract 🤖→🙋
**Why:** Better Auth needs `user`/`session`/`account`/`verification`; per ADR 0004 they
live in the **same Prisma Next contract** as `Recipe`.
**Do:** 🤖 add the four models to `src/prisma/contract.prisma`. 🙋 run
`bun run contract:emit` then `bun run db:update` and read the diff — the contract→DB loop
you'll repeat for every model.
**Verify:** `bun run check` green; tables exist in your dev DB.

### D2 — Custom Prisma Next adapter 🤖 (you: read it, don't write it)
**Why:** Better Auth's built-in adapters target classic Prisma/Drizzle/Kysely — **not
Prisma Next** (ADR 0004). We implement its `Adapter` interface over `db.orm`. Intricate;
Claude writes, you review.
**Do (🤖):** `src/lib/server/auth/adapter.ts` (CRUD via `db.orm`, using the
`prisma-next-queries` skill) + `src/lib/server/auth/index.ts` (`betterAuth({...})` with
`emailAndPassword`). Add `better-auth` dep.
**Verify:** `bun run check` green; instance imports without runtime error.

### D3 — `hooks.server.ts`: mount handler + resolve session 🙋 (learn: hooks + locals)
**Why:** *the* SvelteKit server seam. The Better Auth handler mounts here; session
resolution writes `event.locals.user` so every loader/action can read it.
**Do (🙋, Claude pairs):** create `src/hooks.server.ts` (none exists): keep DB-connect,
mount the auth handler, `auth.api.getSession({ headers })` → `event.locals.session/user`.
Type them in `src/app.d.ts`.
**Verify:** an auth route returns a Better Auth response; `locals.user` is `null` when
logged out.

### D4 — Sign-up / sign-in / sign-out 🙋 (learn: form actions)
**Why:** sign-in/up is **submit-and-navigate** → `frontend-architecture.md` says use
**form actions** (remote functions come later, for submit-and-stay recipe CRUD). Perfect
first form-actions rep.
**Do (🙋, Claude reviews):** `src/routes/(auth)/login/+page.svelte` + `+page.server.ts`
with `actions` calling Better Auth; same for register; a sign-out action. Minimal shadcn
`input`/`label`/`button` — **functional, not pretty** (UX deferred).
**Verify:** register → log in → `locals.user` populated → log out.

### D5 — Protect a route + real owner checks 🙋 (learn: load guards)
**Why:** closes the loop — the catalog currently trusts a hardcoded `DEMO_USER_ID`. Swap
it for the authenticated user, enforced on the server.
**Do (🙋):** in recipes' `+page.server.ts` load, redirect to `/login` when `!locals.user`;
pass `locals.user.id` into `listRecipesForUser(...)`. Keep `src/lib/demo-user.ts` for
seeding only.
**Verify:** logged-out → redirect; logged-in → only your rows. (Optional: a `bun test`
for the unauthenticated path, per `testing.md`.)

### D6 — Graduate the deferred row 🤖
**Do:** in `deferred-rules.md`, move "Better Auth adapter guide" from deferred to a short
rule (or note it's covered by ADR 0004 + `auth-security.md`). Add `BETTER_AUTH_SECRET` /
`BETTER_AUTH_URL` to `.env.example`.

> **Deferred from D (tracked):** passkeys, email verification, password policy, polished
> auth UX, remote-functions-based CRUD.

---

## After this plan → MVP

With the agent setup truthful and a real logged-in user, the next session starts the MVP:
actual recipe features and UX. **Remote functions** and **tests** arrive *with the first
feature that needs them* (their rule docs are already in place as guardrails). Keep the
**mobile-web-first** lens from here on.

---

## To revisit later (deliberately deferred — not done in this phase)

Collected so we tackle them on purpose, not mid-port. None block the MVP.

| Candidate | Observation | Why deferred |
|-----------|-------------|--------------|
| `remote-functions.md` ⇄ `sveltekit-boundaries.md` | ~60% overlap (same thin-handler pattern); the `review.md` glob-map opens **both** for the same change → the one case where overlap is real loaded-context waste | Owner chose to keep as-is for now; consider merging into one "server boundaries & remote functions" doc later |
| "Page vs component split" | Restated near-verbatim in `frontend-architecture.md` **and** `ui-composition.md` | Low cost; revisit if it drifts |
| shadcn guidance (skill + `agent-rules/shadcn-svelte.md` + `app/shadcn-svelte.md`) | Three layers, some restated composition rules | They serve different triggers; acceptable for now |
| `svelte-standards.md` | ~43 lines of "local docs beat external advice" meta | Keep for now (several docs + `.cursor` link it); consider trimming to ~15 lines |
| Pre-land check sequence | In both `testing.md` and `git-workflow.md` | Minor; `git-workflow.md` could own it |
| `prisma-next.md` freshness | Copied from base, not regenerated from the installed template | Consider having `prisma-next:update` refresh it on major bumps |
| Skills `extension-author` | Intentionally **not** installed (we consume, don't author extensions) | Add to `update-prisma-next.mjs` only if we ever author a Prisma Next extension |

**Guiding principle when we do revisit:** optimize for **context economy** (fewest,
most self-contained docs loaded per task) — only merge genuine near-clones that get
loaded *together*; never create a mega-rule.

## Pointers

`AGENTS.md` (hub) · `docs/agent-rules/README.md` (rule index) ·
`docs/decisions/0004-better-auth-authentication.md` (auth contract) ·
`docs/agent-workflows/deferred-rules.md` (what we're postponing) ·
`scripts/update-prisma-next.mjs` (keep the beta stack current) ·
template source: `../phd-webdev-base/`.
