import type { DIETARY_OPTIONS, TIME_BUDGET_OPTIONS } from '$lib/schemas/preferences';

export type Dietary = (typeof DIETARY_OPTIONS)[number];
export type TimeBudget = (typeof TIME_BUDGET_OPTIONS)[number];

export type PreferencesDto = {
	dietary: Dietary | null;
	allergies: string[];
	householdSize: number | null;
	timeBudget: TimeBudget | null;
};
