import { z } from 'zod';
import { LOCALES } from '$lib/i18n/locales';

/**
 * Allowed values for the enum-like preference fields. Kept as `String` columns
 * in the contract (decision #6) and validated here in app code — cheaper to
 * evolve than a DB enum.
 */
export const DIETARY_OPTIONS = ['pescetarian', 'vegetarian', 'vegan'] as const;
export const TIME_BUDGET_OPTIONS = ['quick', 'normal', 'extended'] as const;
export const MAX_EXCLUDED_INGREDIENTS = 50;
export const MAX_EXCLUDED_INGREDIENT_LENGTH = 100;

// Note: `language` is deliberately NOT part of this input. It is owned solely by
// `setLanguageForUser` (driven by the User-tab toggle); routing it through the
// preferences form would let a save with no language field wipe the stored choice.
const dietaryInput = z.enum(DIETARY_OPTIONS).nullable();
const excludedIngredientsInput = z
	.array(z.string().trim().min(1).max(MAX_EXCLUDED_INGREDIENT_LENGTH))
	.max(MAX_EXCLUDED_INGREDIENTS);
const householdSizeInput = z.number().int().min(1).max(12).nullable();
const timeBudgetInput = z.enum(TIME_BUDGET_OPTIONS).nullable();

export const preferencesInput = z.object({
	dietary: dietaryInput.optional(),
	excludedIngredients: excludedIngredientsInput.default([]),
	householdSize: householdSizeInput.optional(),
	timeBudget: timeBudgetInput.optional()
});

// Recipe generation carries a complete, temporary snapshot. Requiring every field
// prevents omitted browser values from being mistaken for persisted profile values.
export const cookingPreferencesInput = z.object({
	dietary: dietaryInput,
	excludedIngredients: excludedIngredientsInput,
	householdSize: householdSizeInput,
	timeBudget: timeBudgetInput
});

export type PreferencesInput = z.infer<typeof preferencesInput>;
export type CookingPreferencesInput = z.infer<typeof cookingPreferencesInput>;

// Read-side parsers reject malformed persisted values. Documented database nulls
// are mapped before parsing by the model layer.
export const excludedIngredientsSchema = z.array(z.string());

export const dietaryValue = z.enum(DIETARY_OPTIONS).nullable();
export const timeBudgetValue = z.enum(TIME_BUDGET_OPTIONS).nullable();
export const languageValue = z.enum(LOCALES).nullable();
