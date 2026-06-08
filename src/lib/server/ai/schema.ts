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
