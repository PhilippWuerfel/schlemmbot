# Deferred Agent Rules

Rules planned for later phases but **not yet added** because the underlying capability is not in this repository. Add the corresponding rule under `docs/agent-rules/` when the capability lands; update [`../agent-rules/README.md`](../agent-rules/README.md) and [`../../AGENTS.md`](../../AGENTS.md) Common Tasks.

| Topic | Add when | Adaptation notes |
|-------|----------|------------------|
| **Prisma migrations** | First app migration workflow beyond contract emit | Align with `.agents/skills/prisma-next-migrations/` and ADR `0003-prisma-next-orm.md` |
| **E2E architecture** | Playwright (or equivalent) configured | Fixtures for auth session; unauthenticated paths |
| **E2E selectors** | E2E suite exists | Stable selectors; avoid brittle CSS |
| **Deploy production** | Deploy pipeline documented in repo | Per [`../product/tech-stack.md`](../product/tech-stack.md) |
| **Recipe images / storage** | File uploads introduced | New ADR; server-side access only |
| **Icon imports** | Icon library chosen (e.g. lucide via shadcn) | Deep per-icon imports if needed |
| **Passkeys** | Passkey login needed beyond email+password | Better Auth `passkey` plugin + contract tables; UX after the basic auth flow lands |
| **Better Auth adapter guide** | Adapter implemented | Graduates in the `2026-06-04-agent-setup-and-foundation` plan (Phase D); rule doc for adapter methods + test doubles when it lands |

## Explicitly not planned

- **Multi-tenant RBAC (`User + Role + Scope`)** — flat user model; see [`../architecture.md`](../architecture.md).
- **WorkOS / external identity port** — Better Auth only (ADR 0004).
- **Rule-as-ADR** — ADRs remain authoritative; see [`documentation-governance.md`](../agent-rules/documentation-governance.md).

## When adding a deferred rule

1. Create `docs/agent-rules/<topic>.md` with required outcomes, implementation rules, and done criteria.
2. Add to [`README.md`](../agent-rules/README.md) index.
3. Add a Common Task pointer in [`AGENTS.md`](../../AGENTS.md) if agents hit it often.
4. Optionally add a thin `.cursor/rules/<topic>.mdc` pointer with `globs`.
5. Remove the row from this file (or mark done).
6. Run `bun run docs:check`.
