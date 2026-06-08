import type { InventoryItemDto } from '$lib/inventory/types';
import type { PreferencesDto } from '$lib/preferences/types';
import type { CookInput } from '$lib/schemas/cook';
import type { RecipeDraft } from './schema';

export type GenerateContext = {
	input: CookInput;
	prefs: PreferencesDto | null;
	inventory: InventoryItemDto[];
};

/** `mock` drives the UI's "Demo recipes" badge — true when no API key was set. */
export type GenerateResult = {
	recipes: RecipeDraft[];
	mock: boolean;
};
