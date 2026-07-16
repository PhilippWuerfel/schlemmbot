import { z } from 'zod';

/**
 * Runtime validators for the parts of a Recipe stored as `Json` columns.
 *
 * `steps` is a `Json?` column in the contract, so the DB hands it back as
 * `unknown`. We parse it on read so the rest of the app sees a real `string[]`.
 * The model maps the documented database null to `[]`; malformed non-null data
 * is rejected.
 */
export const recipeStepsSchema = z.array(z.string());

export const ingredientSchema = z.object({
	name: z.string().min(1),
	amount: z.number().nullable().optional(),
	unit: z.string().nullable().optional(),
	position: z.number().int().default(0)
});

export type IngredientInput = z.infer<typeof ingredientSchema>;

/**
 * Validator for a manual recipe edit, shared by the edit form and the
 * `updateRecipe` command. Looser than the AI draft schema (`server/ai/schema.ts`)
 * on purpose: a stored recipe may legitimately have no summary, no prep time, and
 * an empty ingredient/step list, so editing must allow clearing them. `position`
 * is assigned server-side from array order, so the form omits it.
 */
export const recipeEditInput = z.object({
	title: z.string().trim().min(1).max(200),
	summary: z.string().trim().max(2000).nullable(),
	servings: z.number().int().positive().max(100),
	prepMinutes: z.number().int().positive().max(100000).nullable(),
	ingredients: z.array(ingredientSchema),
	steps: z.array(z.string().trim().min(1))
});

export type RecipeEditInput = z.infer<typeof recipeEditInput>;
