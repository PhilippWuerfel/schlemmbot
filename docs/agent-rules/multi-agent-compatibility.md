# Multi-Agent Compatibility

This repository must stay usable by multiple coding agents at all times.

Supported agents (current):

- **OpenCode** (primary — native `AGENTS.md` + `opencode.json` instructions)
- **Codex** (native `AGENTS.md`)
- **Pi** (native `AGENTS.md`)
- **Cursor** (thin pointer)
- **Claude** (thin pointer)

Docs and skills are a shared interface. No change may make them work for one agent while silently breaking discovery or portability for another.

## Canonical Source

- `AGENTS.md` is the single canonical operator entrypoint.
- `opencode.json` loads `docs/architecture.md` and `docs/agent-rules/*.md` via `instructions` (OpenCode primary workflow).
- Per-agent entrypoints are thin pointers only. They must not duplicate guidance.
  - OpenCode: reads `AGENTS.md` natively; uses `opencode.json`.
  - Codex: reads `AGENTS.md` natively.
  - Pi: reads `AGENTS.md` natively.
  - Claude: `CLAUDE.md` points at `AGENTS.md`.
  - Cursor: `.cursor/rules/agents.mdc` (with `alwaysApply: true`) points at `AGENTS.md`.
- Adding a supported agent means updating this doc and `scripts/check-multi-agent-docs.mjs`, never forking the guidance.

## Invariants

- A pointer entrypoint must exist for every supported agent that needs one and must reference `AGENTS.md`.
- Docs and skills use repo-relative links only. No machine-absolute paths (for example `/Users/...` or `/home/...`).
- Skills live in the vendor-neutral `.agents/skills/` location, not under a single agent's private directory.
- Prisma ORM 8 skills are synced from the installed packages into `.agents/skills/prisma-8/` via `bunx prisma skills sync`; do not restore legacy Prisma Next skills. OpenCode and other agents should load them from that path when the host supports a shared skills directory. Read [`.agents/skills/README.md`](../../.agents/skills/README.md): translate any `pnpm`/`npm`/`npx` in skill examples to `bun`/`bunx`.
- Guidance content stays vendor-neutral: do not hardcode behavior that only one agent can satisfy. Agent-specific mechanics belong only in that agent's pointer or config file.
- When guidance changes, only `AGENTS.md` and the shared `docs/` tree change; pointer files stay thin.

## Enforcement

- `bun run docs:check` verifies these invariants.
- Run it after editing any doc, skill, or agent entrypoint.
- This check is a required gate; treat a failure as a blocking error.

## Done Criteria

- All supported-agent pointer files exist and reference `AGENTS.md`.
- `bun run docs:check` passes.
- No duplicated guidance and no absolute paths were introduced.
