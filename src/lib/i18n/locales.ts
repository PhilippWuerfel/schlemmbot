// The single source of truth for which locales exist and how they are named.
// Everything else (the message catalog, the SSR resolver, the AI prompt language)
// derives its types from `LOCALES`, so adding a third locale starts here.

export const LOCALES = ['en', 'de'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** Human-facing names for the language toggle in the User tab. */
export const LOCALE_LABELS: Record<Locale, string> = {
	en: 'English',
	de: 'Deutsch'
};

/**
 * English names of each locale, for the AI "Respond in {language}" instruction.
 * Kept separate from `LOCALE_LABELS` (which shows each language in its own name):
 * the prompt is written in English, so the model is told "German", not "Deutsch".
 */
export const AI_LANGUAGE_NAME: Record<Locale, string> = {
	en: 'English',
	de: 'German'
};

export function isLocale(x: unknown): x is Locale {
	return typeof x === 'string' && (LOCALES as readonly string[]).includes(x);
}

/**
 * The locale for AI-generated output: the user's saved language preference wins; the
 * per-request locale (cookie / Accept-Language, from `locals.locale`) is the fallback
 * for a user who never set one. Centralized so every streaming AI endpoint resolves it
 * the same way — a new endpoint calls this instead of re-deriving the precedence.
 */
export function resolveAiLocale(
	prefs: { language: Locale | null } | null,
	requestLocale: Locale
): Locale {
	return prefs?.language ?? requestLocale;
}

/**
 * First-visit default: pick a locale from the browser's `Accept-Language` header.
 * Browsers send `Accept-Language` already sorted by preference (highest `q`-weight
 * first), so we trust the list order: walk it and return the first tag we support,
 * matching either exactly (`de`) or by its base language (`de-DE` → `de`). Unsupported
 * languages are skipped (`fr,de` → `de`). A missing header, or no supported match,
 * yields the default.
 */
export function resolveLocale(acceptLanguage: string | null): Locale {
	if (!acceptLanguage) return DEFAULT_LOCALE;

	const tags = acceptLanguage.split(',').map((part) => part.split(';')[0].trim().toLowerCase());

	for (const tag of tags) {
		if (isLocale(tag)) return tag; // exact match: "de"
		const base = tag.split('-')[0]; // region match: "de-DE" → "de"
		if (isLocale(base)) return base;
	}

	return DEFAULT_LOCALE;
}
