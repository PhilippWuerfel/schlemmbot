# Agent Rules Index

This folder is the canonical home for implementation guardrails used by development agents and contributors.

Architecture decisions remain in `docs/decisions/` (ADRs). System shape is documented in `docs/architecture.md`. Entry guidance is in `AGENTS.md`. OpenCode loads these rules via `opencode.json` `instructions`.

## How To Use These Rules

- Read `AGENTS.md` first for operating constraints and escalation rules.
- Scan [`golden-rules.md`](./golden-rules.md) for absolutes every session.
- Use the rule docs below for repeatable implementation guidance.
- If a change affects architecture-level contracts, update the relevant ADR in `docs/decisions/`.

## Always-on

| Rule | What it covers |
|------|----------------|
| [`golden-rules.md`](./golden-rules.md) | Short absolutes: tooling, auth, data flow, docs |
| [`agent-behavior.md`](./agent-behavior.md) | Think first, simplicity, surgical changes, verifiable goals |
| [`typescript-safety.md`](./typescript-safety.md) | No unsafe casts; typed boundaries |

## Auth and data

| Rule | What it covers |
|------|----------------|
| [`auth-security.md`](./auth-security.md) | Server-side session and owner enforcement |
| [`database.md`](./database.md) | Per-user ownership and schema expectations |
| [`sveltekit-boundaries.md`](./sveltekit-boundaries.md) | Protected data flow through server boundaries |
| [`remote-functions.md`](./remote-functions.md) | Default pattern for typed client-to-server CRUD |
| [`ai.md`](./ai.md) | Provider-agnostic LLM features, mock fallback, validate model output |

## Frontend (Svelte 5)

| Rule | What it covers |
|------|----------------|
| [`frontend-architecture.md`](./frontend-architecture.md) | Routes, loaders, remote functions, shadcn-svelte |
| [`svelte.md`](./svelte.md) | Svelte 5 runes, snippets, PageProps, avoid `$effect` for derived state |
| [`ui-composition.md`](./ui-composition.md) | Composable primitives over monolithic components |
| [`shadcn-svelte.md`](./shadcn-svelte.md) | shadcn-svelte install and composition conventions |
| [`responsive-ui.md`](./responsive-ui.md) | Mobile-first defaults, touch targets, both-viewport done criteria |
| [`svelte-standards.md`](./svelte-standards.md) | Local-vs-external standard precedence |

## Testing, git, and docs

| Rule | What it covers |
|------|----------------|
| [`testing.md`](./testing.md) | Test layers, `bun test` patterns, auth test expectations |
| [`git-workflow.md`](./git-workflow.md) | Worktree isolation, commit format, and pre-land verification order |
| [`documentation-governance.md`](./documentation-governance.md) | ADR vs rule criteria and sync checklist |
| [`multi-agent-compatibility.md`](./multi-agent-compatibility.md) | OpenCode, Codex, Cursor, Claude (`bun run docs:check`) |

## Workflows and deferred topics

| Doc | What it covers |
|-----|----------------|
| [`../agent-workflows/review.md`](../agent-workflows/review.md) | Pre-land review checklist and glob → rule map |
| [`../agent-workflows/worktrees.md`](../agent-workflows/worktrees.md) | Worktrees and per-worktree Prisma Dev databases |
| [`../agent-workflows/deferred-rules.md`](../agent-workflows/deferred-rules.md) | Rules to add when e2e or other deferred capabilities land |

## Related Docs

- [Agent Guide](../../AGENTS.md)
- [Architecture](../architecture.md)
- [Decisions (ADRs)](../decisions/)
- [Specs Convention](../specs/README.md)
