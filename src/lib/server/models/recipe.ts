import type { RecipeDetail, RecipeListItem } from '$lib/recipes/types';
import { recipeStepsSchema } from '$lib/schemas/recipe';
import type { RecipeDraft } from '../ai/schema';
import { db } from '../db';
import { ownedRecipe } from './owner-scope';

const LIST_SELECT = ['id', 'title', 'summary', 'servings', 'prepMinutes', 'category'] as const;

/**
 * Persist AI-generated drafts as ordinary owner-scoped Recipe rows (+ their
 * RecipeIngredient children) through the existing creation path — so they appear
 * in the catalog and detail view for free, with no schema change. Wrapped in a
 * transaction so a generation either lands completely or not at all.
 */
export async function createAiRecipesForUser(
	userId: string,
	drafts: RecipeDraft[]
): Promise<RecipeListItem[]> {
	return db.transaction(async (tx) => {
		const created: RecipeListItem[] = [];
		for (const draft of drafts) {
			const recipeId = crypto.randomUUID();
			const row = await tx.orm.Recipe.select(...LIST_SELECT).create({
				id: recipeId,
				userId,
				title: draft.title,
				summary: draft.summary,
				servings: draft.servings,
				prepMinutes: draft.prepMinutes,
				category: null,
				steps: draft.steps
			});
			for (let position = 0; position < draft.ingredients.length; position++) {
				const ingredient = draft.ingredients[position];
				await tx.orm.RecipeIngredient.create({
					id: crypto.randomUUID(),
					recipeId,
					name: ingredient.name,
					amount: ingredient.amount,
					unit: ingredient.unit,
					position
				});
			}
			created.push(row);
		}
		return created;
	});
}

export async function listRecipesForUser(userId: string): Promise<RecipeListItem[]> {
	return db.orm.Recipe.select(...LIST_SELECT)
		.where((r) => r.userId.eq(userId))
		.orderBy((r) => r.title.asc())
		.all();
}

// Owner-scoped detail; the userId filter in the query means a foreign id returns null.
export async function getRecipeForUser(
	userId: string,
	recipeId: string
): Promise<RecipeDetail | null> {
	const recipe = await ownedRecipe(userId, recipeId)
		.include('ingredients', (i) => i.orderBy((row) => row.position.asc()))
		.first();
	if (!recipe) return null;

	return {
		id: recipe.id,
		title: recipe.title,
		summary: recipe.summary,
		servings: recipe.servings,
		prepMinutes: recipe.prepMinutes,
		category: recipe.category,
		ingredients: recipe.ingredients.map((ing) => ({
			id: ing.id,
			name: ing.name,
			amount: ing.amount,
			unit: ing.unit,
			position: ing.position
		})),
		steps: recipeStepsSchema.parse(recipe.steps ?? [])
	};
}