# Git Workflow

Commit message format, worktree use, and pre-land verification for this repository.

## Worktrees

- Use a dedicated worktree and task branch when concurrent work would otherwise share a checkout.
- Place worktrees in `.worktrees/<task>/` under the primary repository checkout.
- Make changes and run task commands from the assigned worktree. Worktrees isolate checkout and branch state, not external services or data; use the repository's documented setup when concurrent tasks need runtime isolation.
- After a task is integrated or abandoned and any needed changes are preserved, remove its worktree with `git worktree remove <path>`.
- Follow [`worktrees.md`](../agent-workflows/worktrees.md) for this project's per-worktree database setup.

## Commit messages

Use this format for every commit:

1. **Subject line:** One short line (ideally ≤50 chars), imperative mood, no period at the end.
2. **Body:** Blank line, then bullet points for what changed.

### Example

```txt
Add recipe list remote function

- Add query handler with Better Auth session check
- Include unauthenticated test for protected route
- Update remote-functions rule cross-links
```

### Bad examples

```txt
Fixed stuff                    # Too vague
Add feature and fix bug        # Multiple concerns; use bullets in body
Added the new API endpoint.    # Past tense, period at end
```

Do not add agent attribution to commits: no "Authored by Cursor" in the message body, and no `Co-authored-by` trailers for coding agents.

When suggesting or writing commit messages, always use this format. Only create commits when the user explicitly asks.

## Pre-land verification

Before opening a PR or landing a release, run these checks **in order** and ensure each passes before proceeding:

1. `bun run check` — SvelteKit sync and type-checking
2. `bun run build` — production build (when the change touches build config or adapters)
3. `bun test <pattern>` — tests relevant to your change (see [`testing.md`](./testing.md))
4. `bun run test:db` — when the change touches Prisma ORM 8 contract, migrations, or DB adapters;
   requires a valid `DATABASE_URL` and fails preflight without one
5. `bun run docs:check` — when docs, skills, or agent entrypoints changed

If any step fails, fix the issue and re-run from that step.

### Scope guidance

- Small UI-only changes: `check` + targeted `bun test` is usually enough.
- Auth, schema, or contract changes: include `test:db` and unauthenticated tests.
- Doc-only changes: `docs:check` is required; `check` if markdown links touch typed examples.

## Don't

- Don't skip hooks with `--no-verify` unless the user explicitly requests it.
- Don't force-push to `main` / `master` without explicit user approval.
- Don't amend commits that were already pushed unless the user explicitly requests it.

## Done criteria

- Commit messages follow subject + bullet body format.
- Pre-land checks match the change scope and all required steps pass.
