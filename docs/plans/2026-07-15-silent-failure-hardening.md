# Plan: Silent-success elimination and stream integrity

**Status:** Implemented 2026-07-16. Runtime policy and broader AI-quality work remain deferred.

**Branch:** `plan/silent-failure-hardening`

## Context

The application has several paths where invalid data, incomplete protocols, database failures, or
tooling failures can become valid-looking empty values or successful outcomes. This hides defects
from users and operators. In the most serious cases, malformed excluded ingredients become "no
excluded ingredients" and
malformed recipe steps become an empty recipe that can be shared or imported.

This plan is intentionally limited to two workstreams:

1. **Silent-success elimination:** invalid input is actionable, invalid persisted data fails, caught
   unexpected errors reach Sentry, and commands or mutations cannot report false success.
2. **Streaming and transaction integrity:** generation and chat complete through a validated
   terminal protocol, and a chat exchange is persisted completely or not at all.

Runtime policy and broader AI-output quality work are deferred. In particular, this plan does not
make `APP_ENV` globally authoritative, change which profiles permit no-key AI mocks, require SMTP or
AI credentials at production startup, or redesign mock output for count, locale, and constraint
fidelity.

## Outcome

Only documented absence may produce `null`, an empty list, or a not-found result. An unexpected
condition must not become `null`, an empty collection, demo data, a successful redirect, a completed
stream, or a successful mutation.

| Condition | Required behavior |
|---|---|
| Optional domain value is absent | Return its documented `null`, empty list, or not-found result |
| User-controlled input is invalid | Preserve the input and return localized field-level feedback; do not report it |
| Persisted non-null value violates its schema | Stop the operation, return a sanitized failure, and report the original error |
| Expected unique create race | Re-read the winning row only after confirming that exact violation |
| Unexpected database, provider, or programming error | Preserve and report the original exception; sanitize client output |
| Stream ends without a valid terminal event | Treat it as protocol failure and commit nothing |
| Mutation affects no owned record | Return the documented not-found result, not success |
| Multi-row operation partially fails | Roll back the complete operation |

## Boundaries

### In scope

- Strict persisted-data parsing for preferences, recipes, shared recipes, and conversation roles.
- Actionable form validation without weakening server validation.
- Exact recovery from expected uniqueness races.
- Accurate auth, mutation, framework preparation, database-test, and destructive-command outcomes.
- Sentry reporting for unexpected exceptions that endpoints intentionally catch.
- Validated terminal generation and chat streams.
- Atomic chat exchange persistence and removal of failed optimistic chat state.
- No fallback from a failed live AI request to mock output.

### Out of scope

- Authentication provider, Better Auth session model, or soft email-verification policy changes.
- Recipe-sharing authorization or expansion of the anonymous share DTO.
- Global runtime-profile policy or startup validation of every subsystem.
- Production AI-key or SMTP requirements.
- Changes to the current profile-specific selection of no-key AI mocks.
- Exact generated recipe count, broad AI field-bound changes, or mock locale and dietary fidelity.
- Retries that could duplicate provider calls or mutations.
- Historical Prisma Next migration edits or new database CHECK constraints.
- Reporting expected validation, authentication, authorization, not-found, cooldown, or rate-limit
  responses to Sentry.

## Approval gate

Exact uniqueness classification may require adding the Prisma Next 0.14-compatible
`@prisma-next/sql-errors` package. Adding a dependency requires owner approval. First confirm that no
declared dependency or existing Prisma Next API provides the required classification; do not import
an undeclared transitive package.

## Workstream 1: Silent-success elimination

### 1. Strict preference parsing

**When it occurs:** A non-null `excludedIngredients` or enum-like preference value exists in the database but no
longer matches the application schema.

**Example:** Stored excluded ingredients contain malformed JSON. `excludedIngredientsSchema.catch([])`
currently turns that corruption into "no excluded ingredients," which can remove a user constraint from recipe
generation.

**Why fix it:** Corrupted persisted data is not the same as an absent optional value. Treating it as
absence hides the defect and can change user-visible safety behavior.

**How:** Remove `.catch([])` and `.catch(null)` from `src/lib/schemas/preferences.ts`. In
`src/lib/server/models/userPreferences.ts`, map only documented SQL/JSON nulls to their documented
DTO values before strict parsing. Throw for every malformed non-null value. Unknown dietary,
time-budget, or language strings must not become an unset preference.

### 2. Strict recipe parsing across private and shared paths

**When it occurs:** A recipe has non-null persisted steps that do not satisfy `recipeStepsSchema`.

**Example:** A shared recipe contains a malformed step object. `.catch([])` currently makes the
recipe appear to have no steps, and an import can copy that fabricated empty state.

**Why fix it:** Private reads, anonymous reads, and imports must agree on data integrity. Returning
partial or invented content hides corruption and allows it to spread.

**How:** Remove `.catch([])` from `recipeStepsSchema`. Map only the contract's legitimate
`steps = null` value to `[]`, then parse strictly in both `src/lib/server/models/recipe.ts` and
`src/lib/server/models/recipeShare.ts`. A malformed shared recipe must fail before any destination
recipe or ingredient row is committed. Keep ADR 0012's minimized anonymous DTO unchanged.

### 3. Runtime validation of persisted conversation roles

**When it occurs:** A stored message role contains a value outside the supported chat-role enum.

**Example:** `role as ChatRole` lets a corrupted value pass TypeScript and later be rendered as an
assistant message or sent to the model.

**Why fix it:** A type assertion does not validate database data. Invalid roles can alter prompt
semantics while appearing valid to the rest of the application.

**How:** Parse persisted roles with the existing runtime role schema in
`src/lib/schemas/chat.ts`. Reject invalid rows before rendering them or constructing model history.

### 4. Actionable user-input validation

**When it occurs:** A user submits a form with a missing, malformed, or out-of-range value.

**Example:** A quantity cannot be parsed, but the handler converts it to `null` or returns a generic
failure. The user cannot tell which field to correct and may lose the entered values.

**Why fix it:** Invalid user input is expected and recoverable. It should be visible to the user but
must not be treated as an operational exception or silently replaced with defaults.

**How:** Use the existing shared Zod schema at the client boundary where practical and always at the
server boundary. Preserve submitted values, return localized field-level errors, and identify the
first invalid field. Do not submit while known client validation errors remain. Do not send expected
validation failures to Sentry. Limit implementation to forms touched by this hardening work; do not
introduce a new form framework or rewrite unrelated forms.

### 5. Exact uniqueness-race recovery

**When it occurs:** Two requests concurrently attempt to create the same one-per-user conversation
or recipe-share row.

**Example:** The losing insert receives the expected unique-constraint violation and should return
the row created by the winning request. A broad `catch` currently risks treating a connection,
permission, foreign-key, or unrelated uniqueness error as that race.

**Why fix it:** Recovery is correct only for the one expected database outcome. Converting every
create failure into a successful re-read hides outages and programming errors.

**How:** In `getOrCreateConversation()` and `getOrCreateForUser()`, catch the original exception and
classify the exact expected unique violation, including its expected table or constraint where the
driver exposes that detail. Re-read only for that violation and rethrow every other error unchanged.
If the race is confirmed but no winning row exists, throw an error with the original exception as
`cause`.

### 6. Accurate auth and mutation outcomes

**When it occurs:** An external auth response is incomplete, an owned mutation finds no row, or an
optional-looking boolean is actually an unknown security state.

**Example:** `emailVerified ?? true` displays an unknown state as verified. An inventory delete can
return success even when `deleteForUser()` deleted nothing. Login can redirect after an incomplete
Better Auth success result with no `user.id`.

**Why fix it:** Success must be established from the operation's documented result, not inferred
from the absence of an exception.

**How:** Treat missing verification state as unverified without changing ADR 0010's soft gate.
Require `user.id` after successful login or raise an internal contract error. Inspect inventory
deletion's boolean and return the same generic 404 used by update for missing or foreign records.
Await deletion in the inventory UI and display a localized failure instead of leaving an unhandled
event-handler rejection.

### 7. Accurate command outcomes

**When it occurs:** A setup or test command suppresses a failing prerequisite or skips all of the
work it claims to verify.

**Example:** `svelte-kit sync || echo ''` exits successfully after framework synchronization fails.
The dedicated DB-test command can succeed when no `DATABASE_URL` is present and every DB suite
skips.

**Why fix it:** CI and developers rely on process exit status. False success allows broken generated
types or untested database changes to proceed.

**How:** Run `svelte-kit sync` directly in `prepare`. Add a small `scripts/test-db.mjs` preflight that
requires a valid PostgreSQL `DATABASE_URL`, runs the current DB test target, and propagates its exit
status. Ordinary non-DB test runs may retain `describe.skipIf(!hasDb)`.

For `scripts/db-reset.mjs`, remove the inferred `process.env.APP_ENV ?? 'dev'` value and require an
explicit `dev` or `agent` profile before constructing a database client. Validate the target URL and
non-empty database name before connecting. This is a destructive-command guard only; it does not
make `APP_ENV` the global runtime-policy authority.

### 8. Observable caught exceptions

**When it occurs:** Generation, chat, or scan endpoints catch an unexpected provider, persistence,
or programming exception so they can return a sanitized HTTP or NDJSON error.

**Example:** Because the endpoint catches a database exception and emits an `error` event,
SvelteKit's unhandled-error hook never reports the original failure to Sentry.

**Why fix it:** Sanitizing the client response is correct, but it must not make the operational cause
invisible. Operators need the original exception type and stack to diagnose the failure.

**How:** Capture the original exception once with Sentry immediately before converting it to a
sanitized server failure. Keep provider/structured-output failures distinguishable from persistence
failures in internal code paths. Do not capture controlled 4xx outcomes. Follow
`docs/deploy/sentry.md`: attach no request bodies, prompts, messages, recipe content, image bytes,
headers, query parameters, or user-identifying context.

### Workstream 1 tests

- Malformed non-null preferences, recipe steps, shared steps, and conversation roles throw; valid
  documented nulls still map to their intended DTO values.
- A malformed shared recipe displays no fabricated content and imports no recipe or ingredient rows.
- Touched forms preserve invalid input and return localized field errors; expected validation does
  not reach Sentry.
- Expected concurrent creation returns the winner; injected non-unique failures are rethrown.
- Missing verification state is unverified, incomplete login success fails, and missing or foreign
  inventory deletion returns 404.
- `prepare`, `test:db`, and reset preflight propagate refusal or failure before reporting success.
- Unexpected caught exceptions are captured once; expected controlled outcomes are not captured.

## Workstream 2: Streaming and transaction integrity

### 1. Shared validated stream events

**When it occurs:** Generation and chat endpoints send NDJSON events that are interpreted separately
by server and client code.

**Example:** The client accepts `event.recipes ?? []` or `event.message || fallback`, so a malformed
event can look like a valid empty result or ordinary server message.

**Why fix it:** Compile-time endpoint types do not validate bytes received by the browser. Both ends
need one runtime contract so missing fields and unknown event types cannot become valid UI state.

**How:** Define small Zod discriminated unions for the existing generation and chat event variants
in a client-safe module. Type the server NDJSON `send()` helper and make `readNdjson()` require the
matching schema and yield inferred events. Remove fallbacks for schema-required payload fields. Keep
the implementation specific to the two existing protocols rather than building a general streaming
framework.

### 2. Exactly one terminal stream outcome

**When it occurs:** A connection closes, a provider fails asynchronously, or the final NDJSON line
arrives without a trailing newline.

**Example:** The browser receives several partial recipe events and then EOF. Without terminal-state
validation, those partial recipes can remain on screen as if generation completed.

**Why fix it:** EOF only says transport ended; it does not prove the operation succeeded. Success
requires an explicit, validated terminal event.

**How:** Flush `TextDecoder`, parse a non-empty final line, and require exactly one `done` or `error`
event. Reject malformed JSON, schema-invalid or unknown events, duplicate terminal events, events
after termination, and EOF before termination. A terminal `done` is sent only after all required
server work succeeds.

### 3. Commit client state only after `done`

**When it occurs:** The UI receives progressive recipe or assistant content before the server has
finished validation and persistence.

**Example:** A new chat message appears optimistically, the stream truncates, and the message remains
looking persisted even though no completed exchange exists on the server.

**Why fix it:** Progressive display is provisional. Leaving it in committed UI state after failure
misrepresents server state and makes retry behavior confusing.

**How:** Keep partial generation and chat data separate from completed state. Commit it only after a
valid `done`. On failure, remove or clearly mark the optimistic local user message and always show a
localized failure. Previous completed generation results may remain visible, but they must not be
presented as the failed request's result.

### 4. Atomic chat exchange persistence

**When it occurs:** Chat currently persists the user's message and assistant response as separate
database writes.

**Example:** The user row is inserted, assistant insertion fails, and future chat history contains a
question with no corresponding response even though the turn never completed.

**Why fix it:** One completed chat turn is one domain operation. Partial persistence corrupts the
conversation history and can change subsequent model context.

**How:** Add `appendExchange(conversationId, userContent, assistantContent)` to
`src/lib/server/models/conversation.ts`. Insert user then assistant rows in one Prisma Next
`db.transaction()`. Require non-empty final assistant text before entering the transaction and emit
`done` only after commit. Remove `appendMessage()` if this change leaves no legitimate
single-message caller.

### 5. Failed AI completion remains failure

**When it occurs:** A live generation or chat provider returns an error, empty output, filtered
content, truncation, or another unacceptable finish state.

**Example:** A failed live call falls back to deterministic mock output, making an outage look like a
successful AI response and potentially persisting demo content.

**Why fix it:** Mock mode is an explicitly selected development capability, not error recovery. A
live request failure must remain observable and must not produce or persist substitute content.

**How:** Validate final provider output and finish state before emitting `done` or persisting. Return
a sanitized unavailable error and report the original unexpected exception where appropriate.
Never switch an already selected live request to mock output after failure. Do not change which
runtime profiles initially select mock mode in this plan.

### Workstream 2 tests

- The reader handles chunk-split JSON, multiple events per chunk, and a valid final line without a
  newline.
- Malformed JSON, schema-invalid events, unknown events, duplicate terminals, post-terminal events,
  and clean EOF without a terminal event fail visibly.
- Cook and chat consumers commit only after `done`; truncated streams commit no partial client state.
- Failed assistant insertion rolls back the user insertion.
- Empty, filtered, truncated, provider-failed, and persistence-failed chat turns persist neither side
  and never emit `done`.
- A failed live provider request never returns mock output.

## Deferred workstream: Runtime policy and broader AI quality

The following work requires separate discussion and approval. It is not a prerequisite for the two
workstreams above:

- Make `APP_ENV` mandatory and authoritative for application-wide AI, SMTP, and runtime decisions.
- Decide whether production startup requires complete SMTP configuration and an AI provider key.
- Change ADR 0006's current no-key mock behavior by runtime profile.
- Centralize and eagerly validate all runtime configuration.
- Enforce exactly `RECIPE_COUNT` generated recipes.
- Align all AI output bounds with persisted and editable field bounds.
- Make every recipe mock locale-aware and fully enforce constraints for dietary preference, excluded
  ingredients, and inventory.
- Add database enums or CHECK constraints for persisted enum-like strings.

These items should get their own plan because they change runtime or product contracts rather than
only preventing failures from being disguised as success.

## Documentation updates

Update documentation only where implemented behavior changes:

- Update `docs/agent-rules/ai.md` with terminal stream semantics, no live-to-mock recovery, atomic
  chat persistence, and caught-error observability.
- Update `docs/agent-rules/testing.md` and `git-workflow.md` to state that the dedicated `test:db`
  command fails preflight without `DATABASE_URL`.
- Update the relevant ADR only if implementation changes a documented contract. Do not revise
  runtime-profile, production-credential, or broad mock-output policy as part of this plan.
- Run `bun run docs:check` after docs, skills, or agent-entrypoint changes.

## Verification order

Run the smallest relevant verification after each implementation group. Before landing the complete
change, run:

1. `bun run check`
2. Focused schema, model, command, auth, inventory, NDJSON, endpoint, and component tests
3. Start an isolated agent database with `bun run db:agent` and apply current migrations
4. `bun run test:db`
5. Focused recipe-share, conversation, generation, chat, and scan integration tests
6. `bun run build`
7. `bun run docs:check`
8. Browser verification with `playwright-cli` at approximately 375 px and 1280 px for invalid form
   feedback, stream failure, chat rollback, inventory delete failure, and verification state

## Done criteria

- Documented absence retains its intended `null`, empty, or not-found meaning.
- Invalid user input remains editable and is explained with localized field-level feedback.
- Malformed persisted non-null data cannot become an ordinary empty/default DTO.
- Only the exact expected uniqueness race is recovered as success.
- Auth, mutation, preparation, DB-test, and destructive-command results cannot report false success.
- Unexpected caught failures are reported once to Sentry without sensitive data; expected controlled
  failures are not reported.
- Generation and chat succeed only through one validated terminal `done` event.
- Partial stream state is never presented or persisted as completed state.
- A chat exchange persists both messages atomically or neither message.
- A failed live provider request never becomes mock success.
- Existing authentication, ownership, anonymous-share minimization, runtime-profile behavior, and
  offline agent-development invariants remain unchanged.
- All focused checks, DB verification where applicable, build, docs validation, and browser
  scenarios pass.
