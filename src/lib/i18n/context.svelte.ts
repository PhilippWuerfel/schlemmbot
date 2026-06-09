import { getContext, setContext } from 'svelte';
import { translate, type TranslateParams } from './translate';
import type { MessageKey } from './messages';
import type { Locale } from './locales';

// Why context, not a module-level `$state`: a module global is shared by every
// request the server handles, so two users requesting different languages at the
// same time would clobber each other's locale mid-render. Svelte context is scoped
// to the component tree of a single render, so each SSR request gets its own.

const I18N_KEY = Symbol('i18n');

export type I18n = {
	readonly locale: Locale;
	t: (key: MessageKey, params?: TranslateParams) => string;
	/** Switch the UI language client-side, instantly (the User-tab toggle calls this). */
	setLocale: (locale: Locale) => void;
};

/**
 * Register the active translator once, in the root layout. `getLocale` is a getter
 * (not a value) so the translator tracks a reactive source — when the layout's
 * locale `$state` changes, every `t()` call re-runs and the UI switches instantly
 * without a round-trip. `setLocale` writes that same `$state`, so the toggle can
 * flip the language before its `setLanguage()` persistence call returns.
 */
export function setI18n(getLocale: () => Locale, setLocale: (locale: Locale) => void): I18n {
	const i18n: I18n = {
		get locale() {
			return getLocale();
		},
		t: (key, params) => translate(getLocale(), key, params),
		setLocale
	};
	setContext(I18N_KEY, i18n);
	return i18n;
}

/** Read the translator inside any descendant component of the root layout. */
export function useI18n(): I18n {
	const i18n = getContext<I18n | undefined>(I18N_KEY);
	if (!i18n) throw new Error('useI18n() called outside an <I18n> provider (root layout).');
	return i18n;
}
