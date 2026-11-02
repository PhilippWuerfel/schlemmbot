# Pre-Land Review

Use this workflow when reviewing a branch diff before merge. Output-only: do not edit files unless the user explicitly asks for fixes.

**Goal:** Flag the few things that actually need to change before merge. When in doubt, LGTM.

## Step 1 — Resolve the change set

Run (best-effort; continue if a step fails):

1. `git fetch origin main --quiet` (ignore failure if offline)
2. `git rev-parse --abbrev-ref HEAD`
3. `BASE=$(git merge-base origin/main HEAD) && git diff --stat "$BASE"...HEAD && git diff "$BASE"...HEAD`
4. `git status --short`
5. `git diff` and `git diff --cached`

The change set is the union of committed diff vs `origin/main`, staged/unstaged changes, and untracked files (read each fully).

Fallback: if no common ancestor with `origin/main`, use `HEAD~1..HEAD` and note it in the summary.

If the union is empty, stop: "No changes vs origin/main — nothing to review."

## Step 2 — Consult relevant rules

Always read:

- [`../agent-rules/golden-rules.md`](../agent-rules/golden-rules.md)
- [`../architecture.md`](../architecture.md) (invariants)
- [`../agent-rules/agent-behavior.md`](../agent-rules/agent-behavior.md)

Then open **only** rules that match changed files. Full index: [`../agent-rules/README.md`](../agent-rules/README.md).

| Changed paths | Open these rules |
|---------------|------------------|
| Auth, Better Auth, sessions, passkeys | `auth-security.md`, ADR `0004-better-auth-authentication.md` |
| `src/lib/remote-functions/**`, client data access | `remote-functions.md`, `sveltekit-boundaries.md` |
| `src/routes/**`, `src/lib/components/**` | `frontend-architecture.md`, `svelte.md`, `ui-composition.md`, `shadcn-svelte.md`, `responsive-ui.md` |
| `**/*.svelte`, `**/*.svelte.ts` | `svelte.md`, `ui-composition.md`, `responsive-ui.md`, `typescript-safety.md` |
| `src/lib/server/**`, `src/prisma/**`, `prisma.config.ts`, `migrations/**` | `database.md`, ADR `0013-prisma-orm-8.md`, `.agents/skills/prisma-8` |
| Tests | `testing.md` |
| `docs/**`, `AGENTS.md`, `.cursor/**`, `opencode.json` | `documentation-governance.md`, `multi-agent-compatibility.md` |
| ADRs, architecture contracts | `documentation-governance.md`, relevant `docs/decisions/*` |

Skip rules that don't apply. When citing a violation, name the rule file (e.g. `auth-security.md`).

## Step 3 — Review focus (low-noise)

Flag issues in these categories:

- **Correctness** — logic errors, missing await, null/undefined paths.
- **Security** — client-side session gating; protected data from browser; DB calls from `.svelte`; missing server session check before read/write.
- **Rule compliance** — only rules opened in Step 2. Sub-areas:
  - **Always-on:** TS, Svelte 5 runes, `bun`/`bunx`, no `as unknown as X`, no `--no-verify`, `docs:check` when docs changed.
  - **Auth:** authenticated + unauthenticated tests for protected features; runtime profile parity.
  - **Data flow:** remote functions for client CRUD; `+server.ts` only for webhooks/callbacks/binary; `PageProps` not manual casts.
  - **Frontend:** composable primitives; no `$effect` for derived state; shadcn in `components/ui/`; mobile-first Tailwind utilities, no hover-only primary actions, touch targets ≥ 44px per `responsive-ui.md`.
  - **DB:** owner field explicit; contract emit and generated artifacts committed when schema changes; reviewed migration package for shared/production changes; no routine `db sign`.
- **Test gaps** — behavior change without test update (don't demand tests for trivial renames).

**Boy-Scout (touched files only, max 1 Minor per review):** one high-impact legacy issue in a file you modified — e.g. `$effect` for derived state, client reaching for DB, obvious unsafe cast. Severity `Minor` only.

**Do not flag:** style preferences, speculative refactors, missing comments, performance without evidence, pass-checks ("rule X passes"), documentation in `docs/specs/**` planning folders unless it contradicts ADRs.

When in doubt about severity, downgrade. When in doubt whether to flag, drop.

## Step 4 — Output format

```md
## Summary

≤2 sentences: what the change does + severity rollup.

## Blockers

- `path:line` — problem. why it matters.

## Majors

- `path:line` — ...

## Minors / Questions

- `path:line` — ...
```

Severity caps: max 3 Blockers, 3 Majors, 3 Minors (Boy-Scout counts toward Minors).

If nothing worth flagging:

```md
## LGTM

One-sentence rationale.
```

## Step 5 — Do not

- Do not edit repo files.
- Do not run tests or linters unless the user asked (developer runs [`git-workflow.md`](../agent-rules/git-workflow.md) pre-land checks separately).
- Do not file-by-file recap the diff beyond the summary.

## Related

- Pre-land commands: [`../agent-rules/git-workflow.md`](../agent-rules/git-workflow.md)
- Cursor invocation: [`.cursor/commands/review.md`](../../.cursor/commands/review.md)
- OpenCode invocation: [`.opencode/command/review.md`](../../.opencode/command/review.md)
