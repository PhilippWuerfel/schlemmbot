import type { Locale } from './locales';

/**
 * The message catalog: every piece of UI/server copy, keyed by a stable id, with
 * one translation per locale. The `satisfies Record<Locale, Record<MessageKey, …>>`
 * constraint is the safety net — if `de` is missing a key that `en` has (or vice
 * versa), `bun run check` fails. Keys are grouped by area with a `section_name`
 * convention; values may contain `{param}` placeholders (see translate.ts).
 *
 * New strings are added here in pairs (en + de) as features are localized.
 */
const en = {
	// Navigation
	nav_recipes: 'Recipes',
	nav_inventory: 'Inventory',
	nav_cook: 'Cook',
	nav_user: 'User'
} as const;

export type MessageKey = keyof typeof en;

const de: Record<MessageKey, string> = {
	nav_recipes: 'Rezepte',
	nav_inventory: 'Vorrat',
	nav_cook: 'Kochen',
	nav_user: 'Profil'
};

export const messages = { en, de } satisfies Record<Locale, Record<MessageKey, string>>;
