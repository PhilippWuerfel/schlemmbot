import { z } from 'zod';

/**
 * Runtime validators for the parts of a Recipe stored as `Json` columns.
 *
 * `steps` is a `Json?` column in the contract, so the DB hands it back as
 * `unknown`. We parse it on read so the rest of the app sees a real `string[]`;
 * an unexpected/malformed value degrades to `[]` rather than throwing.
 */
export const recipeStepsSchema = z.array(z.string()).catch([]);

export const ingredientSchema = z.object({
	name: z.string().min(1),
	amount: z.number().nullable().optional(),
	unit: z.string().nullable().optional(),
	position: z.number().int().default(0)
});

export type IngredientInput = z.infer<typeof ingredientSchema>;
