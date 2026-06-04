# Feature Specs Convention

Use this folder for feature-level planning artifacts that are more specific than ADRs and more durable than chat.

## Folder Shape

Create specs with:

`docs/specs/YYYY-MM-DD-<slug>/`

Default files:

- `shape.md`
- `plan.md`
- `references.md`

Optional file:

- `standards.md` (only when explicit cross-rule mapping is needed)

## File Intent

- `shape.md`
  - problem framing, scope boundaries, and key decisions
- `plan.md`
  - implementation approach and execution plan
- `references.md`
  - links to code, docs, ADRs, and related artifacts
- `standards.md` (optional)
  - explicit list of rules/standards that the feature must satisfy

## When To Use Specs

- required for significant feature work or cross-cutting changes
- optional for tiny, low-risk edits that do not alter documented contracts

## Relationship To ADRs

- Specs are feature-level and can reference one or more ADRs.
- ADRs remain authoritative for architecture-level decisions.
