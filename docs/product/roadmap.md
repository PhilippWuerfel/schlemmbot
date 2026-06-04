# Product Roadmap

This roadmap is directional context, not a delivery commitment.

## Current Priority

This section describes the **v1 (MVP) target**. The immediate build step is the auth +
user slice below; the rest follows once a real logged-in user exists.

- basic user model + Better Auth with simple SvelteKit app scaffold (email + password)
- basic db models: recipe, user preferences, inventory
- MVP UX foundation using tab layout for core components:
    1. Recipes (searchable, scrollable, clickable for DetailView)
    2. Inventory (CRUD for ingredients)
    3. Cook ("cooking companion" — most of AI interaction will happen here)
    4. User (settings, preferences, log out)


## Near-Term

- agent documentation and rules to optimize for web-mobile and web-desktop
- localization setup
- inventory/ingredient management (CRUD: add, edit and delete ingredients including quantity and unit, simple ingredient parser, simple autocomplete, search)
- user preferences (dietary, allergies, household size, time budget)
- recipe catalog and detail views
- cooking companion: AI recipe generation: planetary-health-diet knowledge + intent-based (inventory/seasonal/budget/explore) based on user prompt
- conversation on recipe detail view through hybrid interaction: portion scaling, AI substitution, freetext questions, conversation history per recipe
- CI/CD on VPS (github actions)

## Deferred

- allow user to create different versions of a recipe and take notes
- meal planning and weekly menus
- shopping lists
- recipe images and file storage
- import/export (JSON, common recipe formats)
- sharing or multi-user access
- mobile webapp icon
