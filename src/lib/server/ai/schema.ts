import { z } from 'zod';

/**
 * The single source of truth for a generated recipe: it drives the structured
 * output of the model AND validates what comes back. We never trust raw model
 * output — a draft that fails this schema is treated as an error.
 *
 * `amount` / `unit` are nullable rather than optional so structured output always
 * returns the field (null when not applicable), which is friendlier for the model.
 */
export const recipeDraftSchema = z.object({
	title: z.string().min(1),
	summary: z.string().min(1),
	servings: z.number().int().positive(),
	prepMinutes: z.number().int().positive(),
	ingredients: z
		.array(
			z.object({
				name: z.string().min(1),
				amount: z.number().nullable(),
				unit: z.string().nullable()
			})
		)
		.min(1),
	steps: z.array(z.string().min(1)).min(1)
});

export const recipeDraftsSchema = z.object({
	recipes: z.array(recipeDraftSchema).min(1)
});

export type RecipeDraft = z.infer<typeof recipeDraftSchema>;

/**
 * One candidate item detected in a fridge photo (ADR 0011). The vision model's
 * ONLY job is the name; `count` is filled only for clearly countable discrete units
 * (else null), and `confidence` flags how sure the model is so the UI can surface
 * low-confidence rows. `quantity`/`unit` are deliberately absent — quantity is the
 * user's to set on the confirm screen. Array-capped (no min: an empty/unreadable
 * photo legitimately yields zero items).
 */
export const detectedIngredientSchema = z.object({
	name: z.string().min(1),
	count: z.number().int().positive().nullable(),
	confidence: z.enum(['high', 'medium', 'low'])
});

export const detectedIngredientsSchema = z.object({
	items: z.array(detectedIngredientSchema).max(40)
});

export type DetectedIngredient = z.infer<typeof detectedIngredientSchema>;
export type DetectedIngredients = z.infer<typeof detectedIngredientsSchema>;
