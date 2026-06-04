# Documentation Governance

This document defines how to evolve agent rules and architecture decisions without losing traceability.

## ADR vs Rule

- Use an ADR (`docs/decisions/`) for architecture-level choices.
- Use an agent rule (`docs/agent-rules/`) for repeatable implementation guidance.
- Update both when a new architecture choice creates a new implementation standard.

## Create Or Update An ADR When

- Authentication provider, session model, or custom adapter contract changes.
- Runtime profile behavior changes across `production`, `dev`, or `agent`.
- Data ownership or access contracts change in ways that affect system behavior.
- ORM or contract emit workflow changes.

## Create Or Update A Rule When

- The team needs recurring implementation guidance for similar changes.
- Existing guidance is ambiguous during day-to-day feature work.
- A completed ADR introduces patterns developers must apply repeatedly.

## Mandatory Sync Checklist

When a contract or architecture decision changes, review and update:

- `AGENTS.md`
- `docs/architecture.md`
- `docs/product/tech-stack.md` (if stack or runtime defaults change)
- `opencode.json` (if instruction globs change)
- `docs/agent-rules/README.md`
- affected `docs/agent-rules/*.md`
- `docs/agent-workflows/*` when review or operational procedures change
- relevant ADR in `docs/decisions/`

After any docs, skills, or agent-entrypoint change, run `bun run docs:check` to
confirm multi-agent compatibility (see
`docs/agent-rules/multi-agent-compatibility.md`). Adding or removing a supported
agent requires updating both that rule and `scripts/check-multi-agent-docs.mjs`.

## Strict Ask-First Triggers

Pause and align before merging changes that touch:

- authentication model or Better Auth adapter semantics
- runtime profile behavior parity
- destructive deletions of architecture-significant docs or files

## Size And Clarity Guardrails

- Keep `AGENTS.md` concise and operational.
- Keep `docs/architecture.md` focused on system map/invariants.
- Keep rule docs focused on implementation guidance, not architecture history.
- Prefer linking to deeper docs over duplicating long prose in multiple places.
