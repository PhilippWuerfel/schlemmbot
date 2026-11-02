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
               ├─ prisma-8       (synced from the exact-installed Prisma toolchain)
               ├─ prisma-composer-core-concepts (Composer-only guidance)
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
4. **Skill**, if it touches the DB layer: `.agents/skills/prisma-8` gives the
   version-matched query, contract, and migration mechanics.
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
- The Prisma skills are synced from the exact-installed Prisma CLI into
  `.agents/skills/prisma-8`, `.agents/skills/prisma-composer-core-concepts` and `.agents/skills/prisma-platform-core-concepts`. This keeps the
  guidance aligned with the version pinned in `bun.lock`; Composer guidance is
  loaded only for Composer-specific work.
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
| Add a schema/entity | `database.md` + `.agents/skills/prisma-8`; queries in `src/lib/server/models/` |
| Add a Svelte page/component | `frontend-architecture.md` + `svelte.md` + `ui-composition.md` + `shadcn-svelte.md` + `responsive-ui.md` |
| Self-verify a UI change | `.agents/skills/playwright-cli/SKILL.md` (login as demo user, snapshot, assert) |
| Work in parallel without collisions | `worktrees.md` + `bun run db:agent` (isolated DB per worktree) |
| Review a diff before merge | `/review` command → `agent-workflows/review.md` |
| Change an architecture contract | update the ADR + linked docs (`documentation-governance.md`) → `bun run docs:check` |

---

## Part 2 — Pi onboarding

Pi is supported. It reads `AGENTS.md` natively, uses the shared `.agents/skills/`
directory when its host supports shared skills, and is included in `bun run docs:check`
through the `pi: "AGENTS.md"` entrypoint. It follows the same vendor-neutral workflows
and `bun`-only tooling as OpenCode and Codex.
