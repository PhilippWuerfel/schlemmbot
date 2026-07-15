# Learning notes — Recipe sharing and private import

Companion to the [implementation plan](../plans/2026-07-15-recipe-sharing-and-import.md) and
[ADR 0012](../decisions/0012-recipe-sharing-and-private-import.md). This is a guide to the
feature's boundaries and intentional trade-offs, not a second specification.

---

## What the feature does

An owner can create one unlisted URL for a recipe. Anyone holding that URL can read a live,
read-only representation of the recipe. A signed-in non-owner can explicitly import the current
contents into a new private recipe. The imported recipe is an ordinary `Recipe`, so editing,
deletion, and chat continue to use the established owner-only paths.

The central rule is that sharing is a **narrow read grant**, not a relaxation of recipe ownership:

```txt
Private owner route                    Public route

/recipes/[id]                         /s/[token]
      |                                     |
getRecipeForUser(userId, id)           getSharedRecipe(token)
      |                                     |
Recipe + private conversation          RecipeShare -> minimized Recipe content
      |                                     |
edit / delete / chat                   display only, then optional explicit import
```

The public page never calls `getRecipeForUser`, loads a conversation, or renders `ChatPanel`,
`RecipeEditForm`, delete controls, or share-management controls. Omitting a button is not the
security boundary; the separate server accessor is.

**Django analogy.** `RecipeShare` is an unlisted, UUID-bearing capability URL for a narrowly
serialized `Recipe`. It is not a public `DetailView`, and it does not add a permissive rule to the
normal `Recipe` queryset. Import resembles a `POST` that copies serializer output into a new,
authenticated user's model instance.

## File map

| Layer | File | Responsibility |
| --- | --- | --- |
| Contract | `src/prisma/contract.prisma` | `RecipeShare`: UUID primary key/token, unique `recipeId`, cascade FK to `Recipe` |
| Migration | `migrations/app/20260715T1042_migration/` | Creates only the share table, unique constraint, index, and cascade FK |
| Client-safe DTOs | `src/lib/recipes/types.ts` | Separates `RecipeCore`, `SharedRecipe`, and private `RecipeDetail` |
| Share model | `src/lib/server/models/recipeShare.ts` | All share reads, owner management, and transactional imports |
| RPC boundary | `src/lib/remote-functions/recipe-share.remote.ts` | Validates input, calls `requireUser()`, maps unavailable resources to 404 |
| Private UI | `src/routes/(app)/recipes/[id]/+page.server.ts`, `+page.svelte` | Loads owner share state; creates, copies, and revokes links |
| Shared content | `src/lib/recipes/RecipeContent.svelte` | Presentational title, metadata, ingredients, and steps shared by both routes |
| Public route | `src/routes/s/[token]/+page.server.ts`, `+page.svelte` | Token lookup, cache/robots headers, visitor-specific CTA, explicit import |
| Auth return | `src/lib/server/auth/next.ts`, auth pages | Validates and preserves a safe internal `next` URL |
| Copy | `src/lib/i18n/messages.ts` | English and German labels, feedback, and confirmation text |
| Decision/docs | `docs/decisions/0012-*.md`, architecture/rules | Records the public-access exception and its guardrails |

## Data model: the token is the row ID

```prisma
model RecipeShare {
  id        String   @id
  recipeId  String   @unique
  recipe    Recipe   @relation(fields: [recipeId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
}
```

`id` is both the primary key and the URL bearer token. It is generated with `crypto.randomUUID()`.
UUID v4 has enough entropy for this unlisted-link use case, avoids a second token column, and keeps
revocation simple: delete the row. The database contains the source recipe anyway, so hashing only
the token would not provide useful protection against a database compromise while adding token
lifecycle complexity.

`recipeId` is unique, so there can be exactly one active link per recipe. `onDelete: Cascade` means
deleting a recipe or its owner deletes its share automatically. Importing deliberately does not add
a source relation: an imported recipe must survive source deletion and source-share revocation.

`RecipeShare` has no `userId`. It is **transitively owned** through `Recipe`, just like
`RecipeIngredient`. This does not remove the need for an owner filter: share creation and
revocation first query the recipe with `ownedRecipe(userId, recipeId)`.

### Why `Recipe` has `shares RecipeShare[]`

The relation is physically one-to-one because `RecipeShare.recipeId` is unique. The Prisma Next
PSL provider needs an explicit parent collection for relation traversal/type emission, so the
contract calls it `shares RecipeShare[]`. Application code must still treat it as at most one row;
it does not indicate support for multiple active links.

## DTOs: same visible recipe, different authority

`RecipeContent.svelte` does not receive a database row. It receives either a `SharedRecipe` or a
`RecipeDetail`:

```ts
type RecipeCore = RecipeListItem & { steps: string[] };
type SharedRecipe = RecipeCore & { ingredients: RecipeIngredientContent[] };
type RecipeDetail = RecipeCore & {
  ingredients: Array<RecipeIngredientContent & { id: string }>;
};
```

The only private difference is the ingredient `id`, needed by the edit form. The shared DTO contains
no user ID, name, email, preferences, inventory, conversation, message, or internal ingredient ID.
`getSharedRecipe` parses `Recipe.steps` with `recipeStepsSchema` just like the private recipe model;
JSON from the database remains untrusted until it is parsed.

This gives visual reuse without an unsafe "public mode" flag. The component only renders content;
each route composes its own controls around it.

## Server model: four narrowly-scoped operations

`src/lib/server/models/recipeShare.ts` is the only place that queries `RecipeShare`.

| Function | Caller | Security and behavior |
| --- | --- | --- |
| `getForUser(userId, recipeId)` | private loader and public CTA classification | Proves ownership before returning the active token |
| `getOrCreateForUser(userId, recipeId)` | share command | Owner check, then create one UUID row or return the race winner |
| `revokeForUser(userId, recipeId)` | revoke command | Owner check, then deletes the one row; foreign/missing recipe is `false` |
| `getSharedRecipe(token)` | public loader | Looks up only by token and returns the minimized DTO or `null` |
| `importSharedRecipeForUser(userId, token)` | import command | Reads a valid share and creates a complete independent copy in one transaction |

### The get-or-create race

Two clicks or two browser tabs can both observe no share. The unique database constraint is the
actual guarantee. The model tries the insert; if the constraint rejects the loser, it rereads and
returns the winning token. Do not replace this with a plain select-then-create sequence without the
unique constraint and recovery path.

### Import is a snapshot transaction

Import reads the source through the share token, creates a new UUID for `Recipe`, then new UUIDs for
every `RecipeIngredient`, all in `db.transaction(...)`. It copies title, summary, servings, prep
time, category, parsed steps, and ingredients. It never copies `userId` from the source, a share
row, a conversation, or messages.

The transaction prevents a half-import with a recipe but missing ingredients. It does not freeze the
source before the read: a shared recipe is intentionally live, and import means "copy the state that
was shared when this transaction read it." Repeated imports are valid and create repeated,
independent copies.

## Remote functions: the authenticated mutation boundary

`recipe-share.remote.ts` uses SvelteKit remote-function `command`s because sharing, revocation,
and import are JSON request/response mutations that stay on the current page until the client
navigates. Each command follows the project convention:

```txt
Zod parse -> requireUser() -> model operation -> return minimal result
```

- `getOrCreateRecipeShare(recipeId)` returns only `{ token }`.
- `revokeRecipeShare(recipeId)` returns no data.
- `importSharedRecipe(token)` returns only `{ recipeId }` for the redirect.
- `requireUser()` is server-side and produces 401. A missing source, revoked token, or foreign
  owner-management target produces the same generic 404.

The browser never imports `db`, a server model, or Better Auth. If a future share action needs more
domain behavior, add it to `recipeShare.ts`, not directly to a route or `.svelte` component.

## Public route: intentionally outside `(app)`

`/s/[token]` is not inside the authenticated layout group. Its server loader:

1. Sets `Cache-Control: private, no-store` before rendering. Caching would make revocation slow and
   the CTA changes with the optional current session.
2. Calls `getSharedRecipe(params.token)` and gives invalid, revoked, deleted, and unknown tokens the
   same 404.
3. Uses `locals.user` only to choose a CTA: anonymous, source owner, or signed-in visitor.
4. Does not return an owner identity to the client. It asks `getForUser` only whether the current
   signed-in user owns the shared recipe.

The Svelte page adds `<meta name="robots" content="noindex, nofollow">`. No sitemap, profile,
canonical publication, or public directory is implied by this route.

### CTAs are not authorization

Anonymous users see registration/login links with `next=/s/<token>`. Visitors see `Add to my
recipes`; owners see `Open in my recipes`. These are only UX branches. Import safety comes from the
remote command requiring a session and the model rereading the valid share token. Do not turn an
owner CTA into permission to read a private route by passing recipe IDs around.

## Private route and share controls

The private loader remains behind `(app)` and calls the unchanged `getRecipeForUser`. It additionally
loads the active share token with `getForUser`; this is owner-only data and is never placed in the
public DTO.

The private page is a composition shell:

```txt
back navigation
RecipeContent
  actions snippet: Share, Edit, Delete, visible share-link controls
share feedback
ChatPanel
```

`RecipeContent` accepts an optional `actions` **snippet**, rather than flags like `public`,
`editable`, `showChat`, or `showImport`. Snippets make the parent route's composition explicit and
keep reusable content free of authorization modes. The private page owns `editing`, pending/error
state, commands, dialogs, and chat. The public page renders only `RecipeContent` plus its callout.

### Sharing on desktop and mobile

The Share button first creates/reuses the token, then tries the Web Share API when available. The
link field and independent Copy button always appear immediately next to Share/Edit/Delete; they do
not depend on `navigator.share` or clipboard permission. This matters on desktop Firefox, where
native sharing and clipboard permissions vary.

The field shows the relative path (`/s/<token>`) so it can render during SSR without using
`window`; the Copy action constructs the absolute URL only in a click handler. If clipboard access
is denied, the field selects on focus and the UI tells the user to copy manually. Revoke sits in the
same compact link-control row and still requires `AlertDialog` confirmation.

Tailwind is mobile-first: the link controls stack by default and become a row at `sm`. `min-w-0` on
Buttons compose the existing shadcn `Button`, preserving touch targets and focus behavior.

## Safe auth return

`safeNextPath` in `src/lib/server/auth/next.ts` is deliberately small and server-only. It accepts
only an internal absolute path and otherwise returns `/recipes`. It rejects empty values, absolute
URLs, protocol-relative `//host` URLs, backslashes, relative paths, and malformed URI escapes.

Both login and registration actions use the helper from the request URL immediately before their
303 redirect. Their pages preserve `next` through hidden form fields and login/register cross-links.
The already-authenticated auth-layout redirect uses the same helper. Do not trust a hidden field or
query parameter merely because the client generated it.

Registration/login returns to the share page only. It must never import in a GET request or as a
side effect of authentication; the visitor chooses `Add to my recipes` afterward.

## Svelte 5 practices used here

- **Runes, not legacy APIs.** Pages declare `let { data }: PageProps = $props()` and derive loader
  values with `$derived`. This keeps generated route types flowing from the server loader instead
  of manually casting `page.data`.
- **No `$effect` for data derivation.** Recipe data, active tokens, and URL token values are derived
  from their sources. Event handlers perform real side effects: remote commands, clipboard writes,
  sharing, and navigation.
- **DOM events use Svelte 5 syntax.** `onclick` and `onfocus` are used, not `on:click` or
  `on:focus`.
- **Snippet composition replaces mode props.** `RecipeContent` is a presentational component with an
  optional `actions` snippet. It does not know whether it is private or public.
- **SSR safety.** `window`, `navigator`, and `navigator.clipboard` appear only inside user-initiated
  handlers. The shared UI therefore renders on the server without a browser global.
- **Accessibility.** The share input has a real screen-reader label, copy/revoke use buttons, status
  feedback uses `role="status"`, errors use `role="alert"`, and revocation uses the established
  focus-managing AlertDialog primitive.

## Tests and verification

| Test | What it protects |
| --- | --- |
| `src/lib/server/models/recipeShare.test.ts` | One active share, minimized DTO, revocation, foreign owner denial, independent import, no copied chat, source deletion behavior |
| `src/lib/remote-functions/recipe-share.remote.test.ts` | All share commands return 401 without a session |
| `src/lib/server/auth/next.test.ts` | Internal paths survive; open redirects and malformed inputs fall back |
| Login/register action tests | Successful auth retains valid `next` and rejects external targets |
| Existing recipe detail/remote tests | Private owner checks remain unchanged |

For a database-backed run, start the agent database, apply the contract, then run the targeted tests
with `DATABASE_URL` set. Contract changes require `bun run contract:emit` and a reviewed
`bun run migration:plan`; do not hand-edit `contract.json` or `contract.d.ts`.

Browser verification should cover: owner creates/copies/revokes; anonymous visitor sees full content
and auth CTAs; signed-in visitor imports and lands on private detail; source revoke does not affect
an already imported copy; and both 375px and 1280px have no horizontal scroll. Use the
`playwright-cli` skill for the live pass.

## Change checklist and deliberate non-features

Before changing sharing, preserve these invariants:

- Keep public reads exclusively in `getSharedRecipe(token)`; never accept a public recipe ID.
- Keep `getRecipeForUser`, update/delete, and chat owner-scoped.
- Keep public DTOs free of owner and conversation data, including internal ingredient IDs.
- Keep missing/revoked/deleted shares indistinguishable as 404.
- Keep imports explicit, authenticated, transactional, and source-independent.
- Keep cache headers and `noindex, nofollow` on the public route.
- Add every user-facing string in both `en` and `de`.
- Retest browser behavior where Web Share or clipboard permissions differ.

The feature intentionally does **not** implement indexed publication, author attribution, multiple
links, expiry, invitations/collaboration, source provenance, import history, synchronization,
the access or data contract and should begin with an ADR update rather than a UI-only change.
