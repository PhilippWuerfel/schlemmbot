import type { Cookies } from '@sveltejs/kit';
import type { Locale } from './locales';

// One name + one writer for the locale cookie, shared by every place that touches
// it (the hook reads it; the User-tab toggle and login reconciliation write it), so
// the path/maxAge/sameSite can never drift between writers. Server-only — it takes
// SvelteKit's `Cookies`, never the browser.

export const LOCALE_COOKIE = 'locale';

/** ~1 year — the choice should outlive the session, like a language preference. */
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function setLocaleCookie(cookies: Cookies, locale: Locale): void {
	cookies.set(LOCALE_COOKIE, locale, {
		path: '/',
		maxAge: ONE_YEAR_SECONDS,
		sameSite: 'lax'
	});
}
