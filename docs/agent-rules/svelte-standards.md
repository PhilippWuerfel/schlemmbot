# Svelte and SvelteKit Standards

This repository uses local standards as the source of truth for Svelte and SvelteKit implementation decisions.

## Policy Source of Truth

- Local docs and ADRs are authoritative:
  - `AGENTS.md`
  - `docs/architecture.md`
  - `docs/agent-rules/*`
  - `docs/decisions/*`
- Generic external Svelte guidance is advisory only.

## What Must Stay Local

- server-side session enforcement and protected data boundaries
- Better Auth usage and custom adapter constraints
- remote-functions adoption pattern and server entrypoint choices
- runtime profile parity across `production`, `dev`, and `agent`
- shadcn-svelte placement and composition conventions
- project-specific conventions for data flow, testing, and per-user ownership

## What Can Use External Skill Guidance

- Svelte 5 runes usage patterns and component ergonomics — after applying [`svelte.md`](./svelte.md)
- Svelte/SvelteKit framework idioms that do not alter security or architecture
- shadcn-svelte upstream docs for primitive APIs — after applying [`shadcn-svelte.md`](./shadcn-svelte.md)
- generic refactor patterns for readability and maintainability

## Conflict Resolution

- If an external skill conflicts with local docs, follow local docs.
- If local docs are ambiguous, prefer:
  1. ADRs
  2. `docs/architecture.md`
  3. `docs/agent-rules/*`
  4. external skill guidance
- If ambiguity remains in a high-risk area, stop and align before implementation.

## Done Criteria

- Svelte/SvelteKit changes satisfy local security and architecture rules.
- External guidance is only used where it does not override local policy.
