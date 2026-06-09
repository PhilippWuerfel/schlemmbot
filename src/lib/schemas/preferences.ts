import { z } from 'zod';
import { LOCALES } from '$lib/i18n/locales';

/**
 * Allowed values for the enum-like preference fields. Kept as `String` columns
 * in the contract (decision #6) and validated here in app code — cheaper to
 * evolve than a DB enum.
 */
export const DIETARY_OPTIONS = ['omnivore', 'vegetarian', 'vegan'] as const;
export const TIME_BUDGET_OPTIONS = ['quick', 'normal', 'extended'] as const;

export const preferencesInput = z.object({
	dietary: z.enum(DIETARY_OPTIONS).nullable().optional(),
	allergies: z.array(z.string().min(1)).default([]),
	householdSize: z.number().int().min(1).max(12).nullable().optional(),
	timeBudget: z.enum(TIME_BUDGET_OPTIONS).nullable().optional(),
	language: z.enum(LOCALES).nullable().optional()
});

export type PreferencesInput = z.infer<typeof preferencesInput>;

// Read-side parser for the `allergies` Json column: an unexpected DB value
// (legacy/seed data or a malformed row) degrades to `[]` rather than throwing,
// matching the lenient enum readers below.
export const allergiesSchema = z.array(z.string()).catch([]);

// Read-side parsers for the enum-like String columns: an unexpected DB value
// (e.g. legacy/seed data) degrades to null rather than being mistyped.
export const dietaryValue = z.enum(DIETARY_OPTIONS).nullable().catch(null);
export const timeBudgetValue = z.enum(TIME_BUDGET_OPTIONS).nullable().catch(null);
export const languageValue = z.enum(LOCALES).nullable().catch(null);
