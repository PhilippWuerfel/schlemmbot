import type { RecipeDetail, RecipeListItem } from '$lib/recipes/types';
import { recipeStepsSchema } from '$lib/schemas/recipe';
import { db } from '../db';
import { ownedRecipe } from './owner-scope';

export async function listRecipesForUser(userId: string): Promise<RecipeListItem[]> {
	return db.orm.Recipe.select('id', 'title', 'summary', 'servings', 'prepMinutes', 'category')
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