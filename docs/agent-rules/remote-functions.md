# Remote Functions

Use remote functions as the default client-to-server data path for app CRUD interactions.

## Required Outcomes

- client reads and writes flow through a typed server entrypoint
- session and owner checks are centralized and repeatable
- feature logic remains portable across runtime profiles

## Implementation Rules

- put remote-function modules in `src/lib/remote-functions/`
- group by feature area (e.g. `recipes/`), not by framework file type
- keep handlers thin:
  - validate input
  - resolve session via Better Auth (`auth.api.getSession({ headers })`)
  - run owner check when needed
  - call domain/service function
- avoid direct `db` calls from `.svelte` components
- use `+server.ts` instead of remote functions for:
  - webhooks and third-party callbacks
  - rendered/binary responses (PDF/CSV/ZIP/download streams)

## Adoption Strategy

- migrate incrementally, feature by feature
- start by extracting logic from `+page.server.ts` loads/actions into `src/lib/remote-functions/`
- once a pattern stabilizes, standardize helper wrappers for session + validation

## Done Criteria

- protected app CRUD paths use remote-function modules
- remote-function modules call domain logic through server-side boundaries
- server session behavior is covered by tests
