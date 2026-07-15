# Plan: Recipe sharing and private import

**Status:** Planned (2026-07-15). No implementation has started.

## Context

Recipes are private, user-owned records. Owner-filtered model queries are the authorization
boundary for recipe reads and writes, and the authenticated recipe detail also loads the owner's
private conversation. Sharing therefore must not broaden `getRecipeForUser`, reuse the private
detail loader, or make chat available on another user's recipe.

This plan adds a small, explicit read grant instead:

```text
Private Recipe
    -> RecipeShare -> anonymous read-only page
                          -> import -> new private Recipe
```

The original recipe remains private and owner-scoped. A high-entropy share token permits only a
minimized read of its recipe content. A signed-in visitor can import that content as a new,
independent recipe and then use the existing owner-only features without any second authorization
path for editing, deletion, or chat.

## Goals

- Let an owner share a recipe with one simple, revocable link.
- Let an unregistered visitor read the complete shared recipe without signing in.
- Give anonymous visitors a clear path to registration without hiding recipe content.
- Let a registered visitor add an independent private copy to their recipes.
- Reuse the existing recipe presentation and private feature paths.
- Keep all existing owner checks for update, delete, and chat unchanged.
- Add the minimum durable data and concepts needed for a production-quality implementation.

## Locked decisions

- **One active unlisted link per recipe.** `RecipeShare.recipeId` is unique. The link is not
  listed publicly and is marked `noindex`.
- **The share is an access grant, not a recipe variant.** `RecipeShare` references `Recipe` and
  contains no duplicated recipe fields. There is no database `RecipeBase`, inheritance model, or
  polymorphic recipe hierarchy.
- **The shared page is live.** Until revoked, it shows the current state of the original recipe.
- **Import creates a snapshot.** Import copies the currently shared content into a new ordinary
  `Recipe` owned by the importing user. Original and copy then evolve independently.
- **Imported recipes have no source relation.** No provenance, synchronization, import history, or
  variant graph is stored.
- **Repeated imports are allowed.** Each explicit import creates another independent private copy.
- **All recipes are shareable.** The current model does not persist AI provenance; sharing does not
  add a source discriminator merely to restrict this feature to generated recipes.
- **No chat teaser or blur.** The public page never loads or renders `ChatPanel`, real chat content,
  blurred private content, or disabled owner controls. It renders a clear account/import callout.
- **No owner attribution.** The shared DTO contains no user ID, name, email, preferences, inventory,
  prompt context, conversations, or messages.
- **Revocation is deletion.** Deleting `RecipeShare` invalidates the link. Sharing again creates a
  fresh token. No `active`, `revokedAt`, or `expiresAt` state is needed.
- **Deletion cascades.** Deleting the original recipe or owner deletes its share. Existing imported
  copies remain because they are independent recipes.
- **Auth return is explicit and safe.** Registration/login can return to the share URL through a
  validated internal `next` path. Registration never auto-imports a recipe.
- **No search publication.** SEO publication, sitemap discovery, moderation, and public profiles
  are a separate future product surface.

## UX contract

### Anonymous visitor

The visitor sees the full recipe and a callout after the recipe content:

```text
Use this recipe yourself

Create a free account to add this recipe to your recipes and use personal features.

[ Create free account ]  [ Sign in ]
```

Registration and login preserve a safe `next=/s/<token>` parameter and return the visitor to the
same shared page. The user then confirms the import explicitly.

### Signed-in visitor who does not own the recipe

```text
Use this recipe yourself

Create a private copy in your recipes. You can then use all personal features. Changes to the
original will not affect your copy.

[ Add to my recipes ]
```

The action imports the recipe and redirects directly to `/recipes/<new-id>`.

### Recipe owner

The shared page offers `Open in my recipes` and links to the existing private detail. It does not
offer an unnecessary import of the owner's own recipe.

### Owner sharing controls

The private detail keeps owner actions and adds `Share`. The action creates or reuses the active
share, invokes the Web Share API when available, and falls back to copying the link. An active share
also exposes a clearly labelled, confirmed revoke action.

## Data design

Add one contract model:

```prisma
model RecipeShare {
  id        String   @id
  recipeId  String   @unique
  recipe    Recipe   @relation(fields: [recipeId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
}
```

The exact emitted relation shape must be verified against the installed Prisma Next version before
landing. A `Recipe` back-reference is unnecessary unless a query requires it.

`id` is both the primary key and bearer token. Generate it with `crypto.randomUUID()`; its 122 bits
of randomness are sufficient against enumeration. Hashing it would add token lifecycle complexity
without protecting recipe content from a database compromise, because that same database contains
the source recipes.

`RecipeShare` has no `userId`. It is owned transitively through `Recipe`, matching the existing
parent/child ownership rule. Share creation and revocation first prove ownership of the referenced
recipe in the server model.

## Shared types and UI composition

Do not duplicate recipe definitions and do not add a database inheritance abstraction. Reuse the
visible shape at the TypeScript boundary:

```ts
type RecipeIngredientContent = {
  name: string;
  amount: number | null;
  unit: string | null;
  position: number;
};

type RecipeCore = RecipeListItem & {
  steps: string[];
};

type SharedRecipe = RecipeCore & {
  ingredients: RecipeIngredientContent[];
};

type RecipeDetail = RecipeCore & {
  ingredients: Array<RecipeIngredientContent & { id: string }>;
};
```

Extract one focused `RecipeContent.svelte` component for title, summary, metadata, ingredients, and
steps. It may accept an optional `actions` snippet for controls next to the title.

Compose routes explicitly:

```text
Private detail
  -> navigation
  -> RecipeContent + owner actions
  -> ChatPanel

Shared detail
  -> public header
  -> RecipeContent
  -> registration/import callout
```

Do not build a mode-heavy component with `public`, `editable`, `chatEnabled`, `showImport`, and
similar booleans. Feature-specific controls remain in their route compositions.

## Security invariants

- `getRecipeForUser`, `updateRecipeForUser`, and `deleteRecipeForUser` remain owner-only.
- The chat endpoint remains authenticated and owner-only.
- Public access exists only through `getSharedRecipe(token)`.
- Public lookup accepts no caller-supplied recipe ID.
- The public DTO contains recipe display content only.
- A missing, revoked, or cascade-deleted token produces the same generic 404.
- Share creation and revocation return 404 for missing or foreign recipes.
- Import requires authentication and a valid share token.
- Import copies no conversations, messages, user data, or source relation.
- CSS, blur, disabled controls, and client session state are never authorization mechanisms.
- Shared responses use `Cache-Control: private, no-store`, both for prompt revocation and because
  the CTA depends on the optional current session.
- The shared page sets `robots` to `noindex, nofollow`.
- Auth `next` values accept internal paths only; external, protocol-relative, malformed, and unsafe
  values fall back to `/recipes`.

## Phase 1: Record the access contract and schema

- Add an ADR under `docs/decisions/` for anonymous recipe read grants and private import.
- Update `docs/architecture.md` with the public share flow and its separate read accessor.
- Update the affected auth, database, and server-boundary rules without weakening their defaults.
- Update `docs/product/roadmap.md` when the feature ships, not while it remains planned.
- Add `RecipeShare` to `src/prisma/contract.prisma`.
- Run `bun run contract:emit`.
- Run `bun run migration:plan` and review the generated migration before applying it.
- Apply the migration to an isolated agent database and verify the resulting contract.

**Phase verification:** contract emit succeeds; the migration adds only `RecipeShare`, its unique
constraint, FK, and cascade; existing recipe rows require no backfill.

## Phase 2: Shared DTO and server model

- Refine `src/lib/recipes/types.ts` into reusable core, shared, and private shapes.
- Add `src/lib/server/models/recipeShare.ts` as the sole model module for `RecipeShare` queries.
- Implement `getOrCreateForUser(userId, recipeId)`.
- Implement `revokeForUser(userId, recipeId)`.
- Implement `getSharedRecipe(token)` returning a minimized, validated `SharedRecipe`.
- Implement `importSharedRecipeForUser(userId, token)` in one transaction.
- Parse `steps` with the existing recipe step schema before returning or copying them.
- Generate new recipe and ingredient IDs during import.
- Reuse the source's current recipe fields without copying chat or ownership data.

Use an upsert or equivalent unique-safe operation for get-or-create after proving ownership, so two
concurrent share clicks cannot create duplicate rows.

**Phase verification:** model tests prove owner isolation, anonymous shared reads, revocation,
cascade cleanup, complete import, independent copies, and absence of conversation copying.

## Phase 3: Authenticated share and import commands

- Add `src/lib/remote-functions/recipe-share.remote.ts`.
- Add `getOrCreateRecipeShare(recipeId)` with Zod validation, `requireUser`, and owner enforcement.
- Add `revokeRecipeShare(recipeId)` with the same security boundary.
- Add `importSharedRecipe(token)` with Zod validation and `requireUser`.
- Return only the token needed to construct a share URL and the new recipe ID needed for redirect.
- Map missing and foreign owner operations to generic 404 responses.
- Map unauthenticated commands to 401.

**Phase verification:** targeted command tests cover authenticated success, unauthenticated failure,
foreign owner failure, revoked token import failure, and successful owner-scoped import.

## Phase 4: Reusable recipe content and owner controls

- Extract `RecipeContent.svelte` from the existing private detail page.
- Keep `RecipeEditForm`, delete controls, and `ChatPanel` in the private route composition.
- Add the owner `Share` action to the private recipe detail.
- Ensure the action group wraps safely at a 375 px viewport after adding a third action.
- Use `navigator.share` when available and `navigator.clipboard.writeText` as fallback.
- Add a pending state and localized copy/share feedback.
- Expose a revoke action only while a share exists.
- Confirm revocation with the existing `AlertDialog`; install no new UI primitive.

The private loader may return the owner's active share token so the page can render the current
share state after reload. This value is owner-only data and must remain behind the existing app
layout and owner-scoped recipe load.

**Phase verification:** the private detail still edits, deletes, and chats normally; sharing copies
or opens the link; revocation invalidates it; all actions remain usable on mobile and desktop.

## Phase 5: Public shared page

- Add `src/routes/s/[token]/+page.server.ts` outside the authenticated `(app)` route group.
- Resolve the share through `getSharedRecipe(token)` only.
- Use optional `locals.user` only to derive anonymous, owner, or signed-in visitor CTA state.
- Never load conversations or call the owner-only recipe accessor.
- Set `Cache-Control: private, no-store` in the loader.
- Return generic 404 for invalid shares.
- Add `src/routes/s/[token]/+page.svelte` with a minimal public header.
- Render the shared `RecipeContent` and the appropriate callout.
- Set localized page metadata plus `noindex, nofollow`.
- On import, disable the action while pending and redirect to the new private recipe.
- Render no edit, delete, share-management, or chat controls on this route.

**Phase verification:** anonymous and authenticated visitors see the same recipe content but the
correct CTA; the owner can open the original; an importer lands on a fully functional private copy.

## Phase 6: Safe auth return

- Add one small shared server helper that validates an internal `next` path and returns `/recipes`
  for any invalid value.
- Preserve the valid `next` value through login and registration forms.
- Preserve it in links between login and registration.
- Redirect to the valid path after successful login or registration.
- Keep `/recipes` as the default behavior when `next` is absent.
- Do not perform an import during a GET request or automatically after authentication.

The helper should be general enough for an internal app path but remain small. It must reject at
least absolute URLs, `//host` protocol-relative URLs, backslash variants, and malformed input.

**Phase verification:** login and registration return to a valid share URL; malicious redirect
inputs consistently fall back to `/recipes`; existing deleted/reset query states still work.

## Phase 7: Localization and final documentation

- Add all new English and German strings to `src/lib/i18n/messages.ts`.
- Include sharing, copied/pending/error feedback, revoke confirmation, public callout, registration,
  sign-in, import, and owner-open labels.
- Keep route and component copy out of hardcoded markup.
- Finish the ADR and architecture/rule updates with the implemented names and paths.
- Mark the roadmap sharing item shipped only after end-to-end verification.

## Test matrix

### Data and model

- The owner can create a share.
- Repeated create returns the one active share.
- A foreign user cannot create or revoke a share.
- A valid token returns the complete minimized recipe content.
- Invalid, revoked, recipe-deleted, and account-deleted shares return no content.
- The public DTO contains no owner, preference, inventory, chat, or internal ingredient ID data.
- Import creates a complete private recipe and ingredient set for the importing user.
- Import copies no conversations or messages.
- Original and imported copy can be edited or deleted independently.
- Revoking or deleting the source after import does not remove the imported copy.

### Server boundaries

- Share creation, revocation, and import return 401 without a session.
- Foreign share management returns 404.
- Public shared read works without a session.
- Existing foreign private detail, update, delete, and chat attempts remain denied.

### Auth return

- Valid internal share paths survive login and registration.
- Missing `next` still redirects to `/recipes`.
- Absolute, protocol-relative, backslash, and malformed targets fall back to `/recipes`.
- Login/register cross-links preserve a valid target.

### UI and browser

- The owner can share, copy, and revoke from the private detail.
- Web Share and clipboard fallback paths both report a clear result.
- Anonymous visitors see full content plus registration/sign-in CTAs.
- Signed-in visitors see `Add to my recipes` and reach the imported private recipe.
- Owners see `Open in my recipes` and do not get an import CTA.
- No public page renders chat, edit, delete, or management controls.
- Private and public layouts have no horizontal scroll or cropped controls at 375 px and 1280 px.
- Keyboard focus, pending states, and touch targets remain accessible.

## Verification order

1. `bun run contract:emit`
2. `bun run migration:plan`
3. Apply and inspect the migration in an isolated agent database.
4. `bun run check`
5. `bun test` with targeted share, recipe, route, remote-function, and auth test paths.
6. `bun run test:db`
7. `bun run db:verify`
8. `bun run docs:check`
9. Browser self-verification with the `playwright-cli` skill at mobile and desktop viewports.
10. End-to-end browser flow: anonymous share -> registration return -> explicit import -> private
    detail -> chat; then revoke the source share and confirm the imported copy remains usable.

## Out of scope

- Search-engine-indexed recipe publication
- Public recipe directory, sitemap, canonical publication URLs, or structured recipe SEO data
- Moderation, reporting, public profiles, or owner attribution
- Expiring links or multiple simultaneous links per recipe
- Per-recipient grants, email invitations, or collaboration
- Chat directly against another user's source recipe
- Synchronization between source and imported copies
- Import provenance, history, deduplication, or variant graphs
- Automatic import during registration/login
- Share analytics or conversion tracking
- Static image, PDF, or social-card export
- AI-generation provenance changes

## Done criteria

- An owner can create, use, and revoke one unlisted recipe link.
- An anonymous visitor can read the recipe but no private data or feature state.
- A registered visitor can explicitly create and open an independent private copy.
- All imported-recipe functionality uses the existing owner-only paths unchanged.
- Private recipe IDs alone still grant no foreign access.
- Auth return is protected against open redirects.
- Relevant contract, DB, server, auth, UI, responsive, and documentation checks pass.
