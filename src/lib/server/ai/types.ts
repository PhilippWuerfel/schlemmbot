import type { InventoryItemDto } from '$lib/inventory/types';
import type { PreferencesDto } from '$lib/preferences/types';
import type { CookInput } from '$lib/schemas/cook';
import type { Locale } from '$lib/i18n/locales';
import type { DetectedIngredient, RecipeDraft } from './schema';

export type GenerateContext = {
	input: CookInput;
	prefs: PreferencesDto | null;
	inventory: InventoryItemDto[];
	locale: Locale;
};

/**
 * Result of a streaming generation. `partialObjectStream` yields the recipe set
 * as it fills in (display-only, never persisted); `recipes` resolves to the final,
 * schema-validated drafts — the only thing the endpoint persists. `mock` drives the
 * UI's "Demo recipes" badge — true when no API key was set.
 */
export type RecipeStream = {
	// `recipes` is intentionally `unknown` — these are partial, unvalidated, display-only
	// snapshots (the SDK yields a deeply-partial shape); the endpoint just forwards them.
	partialObjectStream: AsyncIterable<{ recipes?: unknown }>;
	recipes: Promise<RecipeDraft[]>;
	completion: Promise<void>;
	mock: boolean;
};

/**
 * Result of a fridge-photo scan (ADR 0011): the schema-validated candidate items
 * the user reviews, plus `mock` (true when no API key was set — drives the UI's
 * "Demo scan" badge, mirroring the recipe "Demo" badge). The image itself is never
 * part of any result — it is processed in memory and discarded.
 */
export type DetectionResult = { items: DetectedIngredient[]; mock: boolean };
