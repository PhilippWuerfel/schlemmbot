# ADR 0002: Server-Side Data Access

## Status

Accepted

## Context

The application stores personal cooking data. Frontend checks alone are insufficient for secure access control: unauthenticated or wrong-session access must be rejected on the server.

## Decision

All protected reads and writes are enforced on the server.

Client-side session state may influence presentation, navigation, or affordances, but it must never decide access to protected data or mutations.

Protected browser interactions cross one of:

- `+page.server.ts` / `+layout.server.ts` loaders
- form actions
- `+server.ts` endpoints
- remote-function handlers

Default client CRUD uses remote functions in `src/lib/remote-functions/`.

## Hard Principles

- the browser never calls Prisma Next or raw SQL
- server handlers resolve the Better Auth session (`auth.api.getSession({ headers })`) before returning or mutating protected data
- owner checks run on the server for every protected operation

## Current Defaults

- remote functions are the default client-to-server data path
- `+server.ts` reserved for webhooks, the Better Auth handler mount, and binary responses

## Open Change Points

- shared helpers for session + owner validation as the codebase grows
