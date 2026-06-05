# Product Roadmap

This roadmap is directional context, not a delivery commitment.

## Current Priority

- cooking companion: AI recipe generation based on:
    - planetary-health-diet knowledge
    - user intent (inventory/seasonal/budget/explore)
    - internal system prompt combined with actual user prompt


## Near-Term
- localization setup
- inventory/ingredient management: simple ingredient parser (one text on which we extract Name, Quantity, Unit from), simple autocomplete based on typical ingredients, search
- conversation on recipe detail view through hybrid interaction: portion scaling, AI substitution, freetext questions, conversation history per recipe
- CI/CD on VPS (6 vCore, 8 GB RAM, 240 GB SSD) through github actions inspired by vps-infra repo (/home/heckmeck/dev/github/vps-infra)

## Deferred

- allow user to create different versions of a recipe and take notes
- meal planning and weekly menus
- shopping lists
- recipe images and file storage
- import/export (JSON, common recipe formats)
- sharing or multi-user access
- mobile webapp icon

## Shipped

- basic db models: recipe, user preferences, inventory
- MVP UX foundation using tab layout for core components:
    1. Recipes (searchable, scrollable, clickable for DetailView) read-only
    2. Inventory (CRUD for a list of ingredients)
    3. Cook ("cooking companion" — most of AI interaction will happen here)
    4. User (settings such as pw or email change, preferences, log out)
- user preferences (dietary, allergies, household size, time budget)
- recipe catalog and detail views
