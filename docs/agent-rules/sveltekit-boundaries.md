# SvelteKit Server Boundaries

## Required Outcomes

- protected data is only read or mutated on the server
- browser code never reaches the database directly
- session and owner checks happen before protected domain operations

## Implementation Rules

- all protected browser interactions must cross a server boundary:
  - `+page.server.ts` and `+layout.server.ts`
  - form actions
  - `+server.ts` endpoints
  - remote-function handlers
- use `+server.ts` for webhook/callback/binary response scenarios
- a deliberately public route must use a dedicated minimized accessor; never reuse an owner-only
  private loader or expose its data simply by omitting UI controls
- keep page/server loaders thin and delegate data access to `src/lib/server/models/*` (after session resolution)
- resolve the Better Auth session on the server (`auth.api.getSession({ headers })`) before returning or mutating protected data

## Done Criteria

- no protected logic depends on client-side session checks alone
- server entrypoints delegate domain logic instead of embedding raw DB calls in route files
- tests include at least one unauthenticated path for protected flows
