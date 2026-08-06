# Sentry Error Monitoring

Sentry project `schlemmerai` receives unhandled production errors from both sides of the
SvelteKit application:

- browser exceptions through `src/hooks.client.ts`
- server exceptions through `src/instrumentation.server.ts` and `src/hooks.server.ts`

Performance tracing, logs, session replay, user information, cookies, HTTP bodies and headers,
query parameters, local stack variables, and AI prompt/output content are not collected. Expected
4xx responses are not reported by Sentry's SvelteKit error handler.

Generation, chat, and image-scan endpoints intentionally catch provider and persistence failures to
return sanitized HTTP or stream errors. Those paths explicitly capture the original exception once
because caught errors do not reach SvelteKit's unhandled-error hook. They attach no prompt, message,
recipe, image, request, header, query, or user-identifying context. Controlled 4xx outcomes remain
uncaptured.

## VPS Configuration

Copy the project DSN from **Sentry > Project Settings > Client Keys (DSN)**. The DSN is a public
routing key, not an authentication token.

Add the runtime variables to `.envs/.app.prod`:

```env
PUBLIC_SENTRY_DSN=https://PUBLIC_KEY@oORG_ID.ingest.sentry.io/PROJECT_ID
SENTRY_ENVIRONMENT=production
```

The next normal tagged deployment restarts the server with these values. No inbound port or Traefik
change is required; the app only needs outbound HTTPS access to Sentry.

## Alerts

Code reports errors but does not create notification rules. In Sentry, create an Issue Alert for
project `schlemmerai` and environment `production` with these triggers:

- a new issue is created
- a resolved issue regresses

Send the alert to email initially. Add another notification integration only when needed.

## Verification

After deployment, trigger one controlled browser exception from application code and one controlled
server exception. Confirm both appear in Sentry under `production` and that the alert arrives, then
remove the temporary verification code.

Source-map upload is intentionally not configured in this initial integration. Add a build-only
`SENTRY_AUTH_TOKEN` and the Sentry Vite plugin later if generated production stack traces prove
insufficient; the token must never enter the runtime container or repository.
