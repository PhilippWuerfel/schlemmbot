# ADR 0012: Recipe sharing and private import

## Status

Accepted

## Context

Recipes and conversations are private, owner-scoped records. Sharing must allow a visitor to read a
recipe without exposing the private detail path, owner data, or chat.

## Decision

`RecipeShare` is a one-to-one, cascade-deleted child of `Recipe`. Its UUID primary key is an
unlisted bearer token and represents the one active link for that recipe. Creation and revocation
first prove recipe ownership; revocation deletes the row and a later share gets a new token.

The anonymous route resolves content only through `getSharedRecipe(token)`, which returns a
minimized display DTO without owner, chat, preference, inventory, or ingredient identifiers. It is
`noindex, nofollow` and responds with `Cache-Control: private, no-store`.

An authenticated visitor may explicitly import a valid share. The transaction copies the current
recipe fields and ingredients into a new ordinary `Recipe` owned by that visitor. It copies no
conversations, messages, owner data, or source relation; the copy subsequently uses existing
owner-only edit, delete, and chat paths.

Favorite status is private owner metadata: it is excluded from the anonymous DTO and every
imported recipe starts non-favorite.

Login and registration accept only validated internal `next` paths and never auto-import.

## Consequences

- The source remains private: `getRecipeForUser` and all existing mutation/chat checks are unchanged.
- Links are live until revoked; imports are point-in-time independent snapshots.
- There is no search publication, attribution, provenance, synchronization, expiry, or multiple-link model.
