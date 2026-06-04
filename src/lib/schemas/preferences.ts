import { z } from 'zod';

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
	timeBudget: z.enum(TIME_BUDGET_OPTIONS).nullable().optional()
});

export type PreferencesInput = z.infer<typeof preferencesInput>;

/** Parse the `allergies` Json column into a real `string[]` on read. */
export const allergiesSchema = z.array(z.string());

// Read-side parsers for the enum-like String columns: an unexpected DB value
// (e.g. legacy/seed data) degrades to null rather than being mistyped.
export const dietaryValue = z.enum(DIETARY_OPTIONS).nullable().catch(null);
export const timeBudgetValue = z.enum(TIME_BUDGET_OPTIONS).nullable().catch(null);
