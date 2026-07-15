import { sequence } from '@sveltejs/kit/hooks';
import * as Sentry from '@sentry/sveltekit';
import type { Handle } from '@sveltejs/kit';
import { auth } from '$lib/server/auth';
import { svelteKitHandler } from "better-auth/svelte-kit";
import { building } from "$app/environment";
import { isLocale, resolveLocale } from '$lib/i18n/locales';
import { LOCALE_COOKIE } from '$lib/i18n/cookie';

const appHandle: Handle = async ({ event, resolve }) => {

	const session = await auth.api.getSession({
		headers: event.request.headers
	});

	event.locals.session = session?.session ?? null;
	event.locals.user = session?.user ?? null;

	// Resolve the active locale once per request, before the first byte is rendered.
	// A valid `locale` cookie (written by the User-tab toggle and reconciled on login)
	// is the authoritative SSR source; otherwise fall back to the browser's
	// Accept-Language. No DB read here — see ADR 0007 for why the cookie, not the DB,
	// drives SSR.
	const cookieLocale = event.cookies.get(LOCALE_COOKIE);
	event.locals.locale = isLocale(cookieLocale)
		? cookieLocale
		: resolveLocale(event.request.headers.get('accept-language'));

	// Inject the resolved language into `<html lang="%lang%">`. better-auth's
	// svelteKitHandler calls resolve(event) for us, so we wrap resolve to add the
	// transform rather than calling resolve() directly.
	const resolveWithLang: typeof resolve = (ev, opts) =>
		resolve(ev, {
			...opts,
			// The %lang% marker lives only in the <html> tag (first chunk); skip the
			// full-text scan on every later streamed chunk that can't contain it.
			transformPageChunk: ({ html }) =>
				html.includes('%lang%') ? html.replace('%lang%', event.locals.locale) : html
		});

    // set locals before svelteKitHandler — it calls resolve() internally
	return svelteKitHandler({ event, resolve: resolveWithLang, auth, building });
};

export const handle = sequence(Sentry.sentryHandle(), appHandle);
export const handleError = Sentry.handleErrorWithSentry();
