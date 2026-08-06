import { z } from 'zod';
import { LOCALES } from '$lib/i18n/locales';

/**
 * Allowed values for the enum-like preference fields. Kept as `String` columns
 * in the contract (decision #6) and validated here in app code — cheaper to
 * evolve than a DB enum.
 */
export const DIETARY_OPTIONS = ['omnivore', 'vegetarian', 'vegan'] as const;
export const TIME_BUDGET_OPTIONS = ['quick', 'normal', 'extended'] as const;

// Note: `language` is deliberately NOT part of this input. It is owned solely by
// `setLanguageForUser` (driven by the User-tab toggle); routing it through the
// preferences form would let a save with no language field wipe the stored choice.
export const preferencesInput = z.object({
	dietary: z.enum(DIETARY_OPTIONS).nullable().optional(),
	excludedIngredients: z.array(z.string().min(1)).default([]),
	householdSize: z.number().int().min(1).max(12).nullable().optional(),
	timeBudget: z.enum(TIME_BUDGET_OPTIONS).nullable().optional()
});

export type PreferencesInput = z.infer<typeof preferencesInput>;

// Read-side parsers reject malformed persisted values. Documented database nulls
// are mapped before parsing by the model layer.
export const excludedIngredientsSchema = z.array(z.string());

export const dietaryValue = z.enum(DIETARY_OPTIONS).nullable();
export const timeBudgetValue = z.enum(TIME_BUDGET_OPTIONS).nullable();
export const languageValue = z.enum(LOCALES).nullable();
