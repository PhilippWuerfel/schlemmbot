# Learning notes — The agentic workflow

How this repository turns "a coding agent" into a governed, reproducible
contributor — and what it would take to add a new agent ("PI") to the set.

This doc is *teaching* content (kept out of code comments by convention). Each
part explains **why** the design is shaped the way it is before the **how**, with
a Django/web-framework analogy where one helps.

---

## Part 1 — How this repo orchestrates coding agents

### 1.1 The core idea: one canonical source, many thin pointers

Several different agents may open this repo — OpenCode, Codex, Cursor, Claude
Code — and each one looks for its instructions in a *different* file. The naive
approach is to write the rules once per agent. That rots immediately: four copies
drift, and a rule fixed for Cursor stays broken for Claude.

So the repo inverts it. **One file holds all guidance; every agent-specific file
is a thin pointer back to it.**

- **Canonical source:** [`AGENTS.md`](../../AGENTS.md). This is the operator
  guide — Do / Don't / Ask-First / Commands / Common Tasks / Boundaries.
- **Pointers** (must *not* duplicate guidance, only reference `AGENTS.md`):
  - `CLAUDE.md` → "read `AGENTS.md`".
  - `.cursor/rules/agents.mdc` → same, with `alwaysApply: true` so Cursor always loads it.
  - OpenCode reads `AGENTS.md` natively **and** `opencode.json` lists extra
    `instructions` globs (`docs/architecture.md`, `docs/agent-rules/*.md`).
  - Codex reads `AGENTS.md` natively — no pointer file needed.

> **Django analogy.** It's `settings/base.py` plus per-environment
> `settings/dev.py` that does `from .base import *`. The environment file exists
> only so the framework finds *something* at the path it expects; the substance
> lives in one shared base. Here `AGENTS.md` is `base.py`, and `CLAUDE.md` /
> `agents.mdc` are the one-line environment shims.

This is stated explicitly in
[`multi-agent-compatibility.md`](../agent-rules/multi-agent-compatibility.md):
*"Per-agent entrypoints are thin pointers only. They must not duplicate guidance."*

### 1.2 The layer cake — what each directory is for

Reading top-to-bottom is roughly "most general → most executable":

```
ENTRYPOINTS   AGENTS.md  (canonical)
  (per agent) ├─ CLAUDE.md                 → points to AGENTS.md
              ├─ .cursor/rules/agents.mdc  → points to AGENTS.md
              └─ opencode.json             → loads docs/architecture.md + agent-rules/*
                      │
RULES         docs/agent-rules/*.md   "what good looks like" (guardrails)
              ├─ Always-on:  golden-rules, agent-behavior, typescript-safety
              ├─ Auth/data:  auth-security, database, sveltekit-boundaries,
              │              remote-functions, ai
              ├─ Frontend:   frontend-architecture, svelte, ui-composition,
              │              shadcn-svelte, responsive-ui, svelte-standards
              └─ Process:    testing, git-workflow, documentation-governance,
                             multi-agent-compatibility
                      │
WORKFLOWS     docs/agent-workflows/*.md   "multi-step procedures"
              ├─ review.md      (pre-land diff review + glob→rule map)
              ├─ worktrees.md   (one worktree + one prisma dev DB per task)
              └─ deferred-rules.md (rules to add when e2e/deploy/migrations grow)
                      │
DECISIONS     docs/decisions/0001..0011   ADRs — the *why* behind contracts
PLANNING      docs/plans/ · docs/specs/ · docs/research/ · docs/product/
TEACHING      docs/learning/   (this file lives here)
                      │
SKILLS        .agents/skills/   "executable how-to" (vendor-neutral)
              ├─ prisma-next-*  (pinned to upstream v0.13.0 via skills-lock.json)
              ├─ playwright-cli (drive a real browser to self-verify UI)
              └─ shadcn-svelte  (add/compose UI primitives)
                      │
COMMANDS      .opencode/command/review.md · .cursor/commands/review.md
              (slash-command wrappers that just say "follow agent-workflows/review.md")
                      │
ENFORCEMENT   scripts/check-multi-agent-docs.mjs  (`bun run docs:check`)
```

The key mental model: **rules say *what*, workflows say *in what order*, ADRs say
*why*, skills are *runnable how-to*, and the checker keeps the pointers honest.**

### 1.3 How discovery differs per agent

| Agent | Reads instructions from | Pointer file in repo | Skills discovery |
|-------|------------------------|----------------------|------------------|
| **OpenCode** (primary) | `AGENTS.md` natively + `opencode.json` `instructions` globs | none needed | shared dir, when host supports it |
| **Codex** | `AGENTS.md` natively | none needed | reference-based |
| **Cursor** | `.cursor/rules/*.mdc` | `.cursor/rules/agents.mdc` (`alwaysApply: true`) | reference-based |
| **Claude Code** | `CLAUDE.md` | `CLAUDE.md` | reference-based |

**An important nuance most people miss:** only OpenCode truly *auto-loads* the
rule corpus (via `opencode.json`). For Cursor and Claude, the pointer pulls in
`AGENTS.md`, and everything deeper — the rule docs, the skills under
`.agents/skills/` — is reached **by reference**: the agent reads them on demand
because `AGENTS.md` links to the path. Nothing magically injects
`.agents/skills/playwright-cli/SKILL.md` into a Claude session; `AGENTS.md`'s
Common-Tasks table tells the agent where to open it. Hold onto this — it is the
crux of Part 2.

### 1.4 The orchestration spine — a worked example

Say an agent is asked to *add a protected "delete recipe" action*. The repo
routes it like this, without anyone hand-holding:

1. **Entry** — agent reads its pointer → `AGENTS.md`.
2. **Common Tasks table** (`AGENTS.md`) maps the intent:
   *"Add a protected action → `auth-security.md` + `testing.md`"* and
   *"Add a remote function → `remote-functions.md` (validate → session → owner
   check → domain)"*.
3. **Always-on rules** still apply: `golden-rules.md` (bun only, server-side
   enforcement, per-user ownership), `agent-behavior.md` (smallest surgical
   change).
4. **Skill**, if it touches the DB layer: the Prisma Next skills under
   `.agents/skills/prisma-next-*` give the exact query/contract mechanics.
5. **Runtime**: work happens in a worktree on `agent` profile
   (`bun run db:agent` → isolated `prisma dev` DB) per
   [`worktrees.md`](../agent-workflows/worktrees.md).
6. **Self-verify**: drive the live UI with the `playwright-cli` skill (log in as
   the seeded demo user, snapshot, assert).
7. **Review**: [`review.md`](../agent-workflows/review.md) is the orchestration
   spine. It resolves the diff, then uses a **glob → rule map** so the reviewer
   only opens rules that match changed paths (e.g. `auth` files → `auth-security.md`
   + ADR 0004), and emits a fixed Blockers/Majors/Minors format.
8. **Land**: `git-workflow.md` pre-land checks; `bun run docs:check` if any docs
   or skills changed.

So "orchestration" here isn't a runtime engine — it's a **documented routing
graph**: `AGENTS.md` is the router, the Common-Tasks and review glob tables are
the routing rules, and the agent walks the graph.

### 1.5 Skills, pinned and vendor-neutral

Skills are the one part that is *executable how-to* rather than prose.

- They live in **`.agents/skills/`** — deliberately vendor-neutral, **not** under
  `.claude/skills` or `.cursor/skills`. The checker actively *fails* if it finds
  an agent-private skills dir (see §1.6). Why: a skill under one agent's private
  folder is invisible to the others.
- The Prisma Next skills are **vendored from upstream** (`prisma/prisma-next`) and
  **pinned** in [`skills-lock.json`](../../skills-lock.json) to `v0.13.0` with a
  `computedHash` per skill — a lockfile, exactly like `bun.lock`. This makes the
  guidance reproducible and lets you detect upstream drift.
- Because they're vendored, the examples sometimes show `npm`/`pnpm`-family
  commands. The repo's rule is **always translate to `bun`/`bunx`** — stated in
  [`.agents/skills/README.md`](../../.agents/skills/README.md) and enforced for
  *non-vendored* docs by the checker.

### 1.6 The compatibility contract and its enforcement

`bun run docs:check` (`scripts/check-multi-agent-docs.mjs`) is the gate that keeps
the "one source, many pointers" model from rotting. It is dependency-free and runs
in CI. It verifies:

- **Every supported agent has its pointer file and it references `AGENTS.md`.**
  The supported set is hard-coded:
  ```js
  const AGENT_ENTRYPOINTS = { codex: "AGENTS.md", claude: "CLAUDE.md",
                              cursor: ".cursor/rules/agents.mdc" };
  ```
  (OpenCode is validated separately via `opencode.json`.)
- **`opencode.json` exists** and loads agent rules/architecture.
- **No machine-absolute paths** (`/home/...`, `/Users/...`, `C:\`) in any doc or
  skill — they'd break on another machine.
- **No `npm`/`pnpm`/`yarn` commands** in project docs (vendored skills exempt).
- **No agent-private skills dirs** (`.claude/skills`, `.cursor/skills`,
  `.codex/skills`, `.opencode/skills`) — skills must stay in `.agents/skills/`.

Treat a failure as a blocking error. Adding or removing a supported agent means
editing **both** `multi-agent-compatibility.md` **and** this script —
`documentation-governance.md` lists this in its mandatory sync checklist.

### 1.7 Typical use cases (cookbook)

| I want to… | Walk this path |
|------------|----------------|
| Add a protected action | `AGENTS.md` Common Tasks → `auth-security.md` + `testing.md` → `remote-functions.md` |
| Add a schema/entity | `database.md` + `.agents/skills/prisma-next-*`; queries in `src/lib/server/models/` |
| Add a Svelte page/component | `frontend-architecture.md` + `svelte.md` + `ui-composition.md` + `shadcn-svelte.md` + `responsive-ui.md` |
| Self-verify a UI change | `.agents/skills/playwright-cli/SKILL.md` (login as demo user, snapshot, assert) |
| Work in parallel without collisions | `worktrees.md` + `bun run db:agent` (isolated DB per worktree) |
| Review a diff before merge | `/review` command → `agent-workflows/review.md` |
| Change an architecture contract | update the ADR + linked docs (`documentation-governance.md`) → `bun run docs:check` |

---

## Part 2 — Onboarding a new agent ("PI"): does this work seamlessly?

**Short answer:** the *guidance* layer will work for PI with little or no change —
that is exactly what the canonical-source design buys you. The *discovery*,
*enforcement*, and *skills* layers will **not** be seamless until you make a few
deliberate edits. Below is the gap analysis and the concrete checklist.

Because PI isn't in the repo yet, the one fact that determines the effort is
**how PI discovers its instructions**. There are three common patterns; the repo
already has a precedent for each:

| PI's discovery model | Precedent in this repo | Effort to onboard |
|----------------------|------------------------|-------------------|
| Reads `AGENTS.md` natively | Codex | **Lowest** — register PI, no new pointer file |
| Reads a dedicated pointer file (e.g. `PI.md` / `.pi/…`) | Claude (`CLAUDE.md`), Cursor (`.mdc`) | **Low** — add a thin pointer |
| Loads a config with instruction globs | OpenCode (`opencode.json`) | **Low–medium** — add a config that points at the same globs |

### 2.1 What "seamless" actually requires

A new agent is fully onboarded only when all four layers line up:

1. **Discovery** — PI finds `AGENTS.md` (directly or via a pointer).
2. **Enforcement** — `bun run docs:check` knows PI exists and validates its pointer.
3. **Skills** — PI can reach `.agents/skills/` without expecting a private dir.
4. **Commands** — PI has a `review` (and any future slash-command) wrapper, or can
   follow the vendor-neutral workflow doc directly.

### 2.2 Gap analysis

| Layer | Seamless today? | Why / what's missing |
|-------|-----------------|----------------------|
| **Guidance** (`AGENTS.md`, rules, ADRs) | ✅ Yes | Vendor-neutral by design; PI reads the same content as everyone else. |
| **Discovery** | ⚠️ Depends | If PI reads `AGENTS.md` natively, nothing needed. Otherwise PI loads *nothing* until you add its pointer/config — there's no `PI.md` and `docs:check` won't create one. |
| **Enforcement** | ❌ No | `AGENT_ENTRYPOINTS` in `check-multi-agent-docs.mjs` has no `pi` entry, and `multi-agent-compatibility.md`'s supported list omits PI. The check will *pass while silently ignoring PI* — a false green. |
| **Skills discovery** | ⚠️ Reference-only | Same caveat as Claude/Cursor: skills are reached *by reference* from `AGENTS.md`, not auto-injected. If PI expects skills in a private `.pi/skills/` folder, that **conflicts** with the "no agent-private skills" invariant (the checker would fail it). PI must be told to load from `.agents/skills/`. |
| **Commands** | ⚠️ Partial | `review` wrappers exist only for OpenCode and Cursor. PI either needs its own wrapper in PI's command format, or must invoke `agent-workflows/review.md` directly. |
| **Tooling/runtime** | ✅ Yes | `bun`-only, runtime profiles, worktrees, `prisma dev` are agent-identity-agnostic — they work for PI unchanged, *provided PI's environment has bun + Docker/Postgres*. |

### 2.3 Recommended changes (checklist)

Do these in one change, then run `bun run docs:check`:

1. **Register PI in the contract doc.** Add PI to the "Supported agents" list in
   [`multi-agent-compatibility.md`](../agent-rules/multi-agent-compatibility.md),
   stating its discovery model in one line (native `AGENTS.md` vs pointer vs config).
2. **Add PI's entrypoint.**
   - *If PI reads `AGENTS.md` natively:* no new file — note "reads `AGENTS.md`
     natively, no pointer" like Codex.
   - *If PI uses a pointer:* create a thin `PI.md` (or PI's expected path) that
     says only *"All operator guidance lives in `AGENTS.md`. Read it first."* —
     mirror `CLAUDE.md` exactly. **Do not duplicate guidance.**
   - *If PI uses a config:* add it loading the same globs as `opencode.json`
     (`docs/architecture.md`, `docs/agent-rules/*.md`).
3. **Teach the checker about PI.** Add PI to `AGENT_ENTRYPOINTS` (or the
   OpenCode-style branch) in `scripts/check-multi-agent-docs.mjs` so the invariant
   "pointer exists and references `AGENTS.md`" is actually enforced. Without this
   step the onboarding is invisible to CI and will silently drift.
4. **Skills location.** Confirm PI can load skills from `.agents/skills/`. If PI
   *insists* on a private dir, **do not** create `.pi/skills/` (the checker bans
   it and it breaks portability) — instead add a symlink or a one-line pointer in
   PI's config to `.agents/skills/`, and document the mechanism in the contract doc.
5. **Command wrappers.** If PI supports slash commands, add `review` in PI's
   command format (a 3-line wrapper that defers to
   `docs/agent-workflows/review.md`, like the OpenCode/Cursor ones). Otherwise
   document that PI runs the workflow doc directly.
6. **Bun translation reminder.** If PI's host auto-discovers any vendored skill
   text, make sure PI also honours the `.agents/skills/README.md` rule:
   translate vendored `npm`/`pnpm` commands → `bun`/`bunx`.
7. **Run the gate:** `bun run docs:check` must pass; update
   `documentation-governance.md`'s sync checklist mention if the agent list is
   referenced there.

### 2.4 Rough edges worth flagging

- **The checker only proves a pointer *exists and mentions `AGENTS.md`*.** It does
  **not** verify PI actually loads it at runtime, nor that PI honours the rules.
  Onboarding PI is necessary plumbing, not proof of compliance — validate with a
  real PI session (e.g. ask PI to run the `review` workflow and confirm it opens
  the right rule files).
- **Skills are reference-loaded, not injected, for every pointer-based agent.**
  This is already true for Claude and Cursor today; PI inherits the same friction.
  If "seamless" to you means *PI auto-suggests the playwright-cli skill*, that
  won't happen from `.agents/skills/` alone — PI only finds it because `AGENTS.md`
  links it. If PI has a native skills/marketplace system, decide whether to
  register the shared dir with it (preferred) rather than fork skills into a
  private location.
- **A false-green risk.** Until step 3 is done, `docs:check` passes *without*
  knowing about PI — so a missing or malformed PI pointer won't be caught. This is
  the single most important change: enforcement must know the agent exists.
- **Environment assumptions.** The runtime layer is agent-neutral but not
  zero-dependency: PI's execution environment still needs `bun`, and `agent`-mode
  work needs the ability to run `prisma dev` (PGlite) or Docker Postgres. Confirm
  PI's sandbox allows the `db:agent` flow before promising worktree parity.

### 2.5 Bottom line

The repo was *built* to absorb a new agent: vendor-neutral guidance, one canonical
source, thin pointers, a vendor-neutral skills dir, and a checker to police it. So
PI's onboarding is **low effort but not zero, and not automatic**. The work is
four small edits — contract doc, pointer/config, checker registration, command
wrapper — plus a decision about how PI discovers skills. The biggest trap is
treating a green `docs:check` as "done": it only becomes meaningful once PI is
added to `AGENT_ENTRYPOINTS`. Make enforcement aware of PI first, then everything
else is mechanical.
