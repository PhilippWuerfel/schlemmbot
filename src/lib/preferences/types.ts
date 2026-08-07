import type { DIETARY_OPTIONS, TIME_BUDGET_OPTIONS } from '$lib/schemas/preferences';
import type { Locale } from '$lib/i18n/locales';

export type Dietary = (typeof DIETARY_OPTIONS)[number];
export type TimeBudget = (typeof TIME_BUDGET_OPTIONS)[number];

export type PreferencesDto = {
	dietary: Dietary | null;
	excludedIngredients: string[];
	householdSize: number | null;
	timeBudget: TimeBudget | null;
	language: Locale | null;
};
