# Product Roadmap

This roadmap is directional context, not a delivery commitment.

## Current Priority

- Lega stuff: About, Imprint, Privacy


## Near-Term
- quantity scaling: increase/decrease ingredient quantity for recipes based on number of servings
- scheduled DB backup strategy: a shared `vps-infra` template with retention, inherited per-project like the deploy scripts; the repository provides an operator-triggered backup and restore rehearsal for high-risk changes
- auth flow: redirectTo deep-link return, passkeys, email verification / password reset, OAuth providers (optional), rate limiting.

## Deferred

- allow user to create different versions of a recipe and take notes
- meal planning and weekly menus
- shopping lists
- recipe images and file storage
- import/export (JSON, common recipe formats)
- mobile webapp icon

## Shipped

- basic db models: recipe, user preferences, inventory
- MVP UX foundation using tab layout for core components:
    1. Recipes (searchable, scrollable, clickable for DetailView) read-only
    2. Inventory (CRUD for a list of ingredients)
    3. Cook ("cooking companion" — most of AI interaction will happen here)
    4. User (settings such as pw or email change, preferences, log out)
- user preferences (dietary, excluded ingredients, household size, time budget)
- recipe catalog and detail views
- cooking companion: AI recipe generation (planetary-health-diet grounding, intent +
  inventory + preferences, provider-agnostic via the Vercel AI SDK, offline mock fallback)
  — see ADR 0006
- recipe deletion / management: auto-saved AI recipes accumulate read-only; a minimal
  owner-scoped delete (RecipeIngredient cascade already in place) closes that gap
- conversation on recipe detail view through hybrid interaction: portion scaling, AI substitution, freetext questions, conversation history per recipe
- localization (English + German): typed message catalog, cookie/DB/Accept-Language locale
  resolution with SSR `<html lang>`, User-tab toggle, and locale-driven AI output — see ADR 0007
- inventory/ingredient management: one smart text field (bilingual parser → name/quantity/unit
  with live preview) + typo-tolerant autocomplete over a global BLS 4.0 reference table
  (`pg_trgm`), linking pantry items to canonical ingredients — see ADR 0008
- CI/CD on VPS (6 vCore, 8 GB RAM, 240 GB SSD) through github actions inspired by the `vps-infra` repo
- unlisted, revocable recipe sharing with anonymous reading and explicit private import
