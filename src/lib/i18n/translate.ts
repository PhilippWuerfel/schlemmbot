import { messages, type MessageKey } from './messages';
import type { Locale } from './locales';

export type TranslateParams = Record<string, string | number>;

/**
 * Framework-free translator. Looks up `key` in the catalog for `locale` and fills
 * `{name}`-style placeholders from `params`. Used directly by server code (AI
 * prompts, `fail()`/`error()` messages); the Svelte `t()` (context.svelte.ts)
 * wraps this so components don't pass the locale around.
 *
 * An unknown placeholder is left as-is (`{name}`) rather than blanked, so a typo is
 * visible. The `key` is typed as `MessageKey`, so a missing key is a compile error,
 * not a runtime miss.
 */
export function translate(locale: Locale, key: MessageKey, params?: TranslateParams): string {
	const template = messages[locale][key];
	// Skip the regex scan for the common case: no params, or a static template with
	// no `{placeholder}` to fill.
	if (!params || !template.includes('{')) return template;
	return template.replace(/\{(\w+)\}/g, (match, name: string) =>
		name in params ? String(params[name]) : match
	);
}
