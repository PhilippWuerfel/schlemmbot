# Frontend Architecture

How the frontend is laid out and where new things go. For Svelte 5 syntax see [`svelte.md`](./svelte.md); for component composition see [`ui-composition.md`](./ui-composition.md) and [`shadcn-svelte.md`](./shadcn-svelte.md); for server boundaries see [`sveltekit-boundaries.md`](./sveltekit-boundaries.md).

## Route layout

Current structure (evolve as features land):

- `src/routes/**` — SvelteKit routes (pages, layouts, server loads, API endpoints)
- `src/lib/remote-functions/**` — typed client ↔ server data access (`query` / `command` handlers)
- `src/lib/server/**` — server-only modules: `db.ts`, `models/*` (ORM access per contract model), `auth/*` (Better Auth instance, adapter, passkey plugin)
- `src/lib/components/ui/**` — shadcn-svelte primitives (generated; treat as vendored UI)
- `src/lib/components/**` — app-specific composed components

## Loaders vs. client fetches

Prefer server-side loading:

- **`+page.server.ts` / `+layout.server.ts`** for data that needs auth, SSR, or server-only clients. Resolve the Better Auth session (`auth.api.getSession({ headers })`) before returning protected data.
- **`+page.ts` / `+layout.ts`** only when data is safe on the client (no secrets, no protected domain data).
- **Client-side fetches** for user-triggered actions, optimistic updates, and polling — through remote functions, not direct DB access.

Always type load data via `PageProps` / `LayoutProps` from `./$types`. See [`svelte.md`](./svelte.md).

## Remote functions vs. API routes

- **Default:** protected CRUD and reads from the browser → `src/lib/remote-functions/**/*.ts` (see [`remote-functions.md`](./remote-functions.md)).
- **`+server.ts`:** webhooks, third-party callbacks, binary/download responses.
- Do not add new `/api/*` routes for data loading or mutation that a remote function can serve.

## Forms

- Validation schemas live in `src/lib/schemas/` (Zod when adopted). Share the same schema between client forms and server handlers.
- Prefer SvelteKit **form actions** when the UX is submit-and-navigate.
- Prefer remote functions when the UX is submit-and-stay or in-place update.
- Use shadcn-svelte form primitives where they fit; see [`shadcn-svelte.md`](./shadcn-svelte.md).
- Do not store form state in `$effect`; use `$state` + `$derived`. See [`svelte.md`](./svelte.md).

## Component placement

- **`src/lib/components/ui/**`** — shadcn-svelte output; avoid hand-editing unless fixing upstream issues.
- **`src/lib/components/**`** — shared app components used across features.
- **Feature-local folders** (e.g. `src/lib/recipes/components/`) — components scoped to one feature.
- **Route-colocated components** — if used by one route only, place next to `+page.svelte` in that route folder.

Rule of thumb: **push components down the tree until a second consumer appears**.

## Page vs. component split

- `+page.svelte` composes: reads `data` / `form`, wires state, renders components. Keep it short.
- Domain logic lives in `.svelte.ts` modules, `src/lib/<feature>/`, or `src/lib/server/models/*` — not embedded in large page templates or route loaders.

## Done criteria

- New routes follow loader vs. remote-function boundaries.
- Protected data never loaded or mutated from client-only code paths.
- Components are placed at the lowest appropriate level in the tree.
