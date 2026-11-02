import type { RecipeDetail, RecipeListItem } from '$lib/recipes/types';
import { recipeStepsSchema, type RecipeEditInput } from '$lib/schemas/recipe';
import type { RecipeDraft } from '../ai/schema';
import { db } from '../db';
import { ownedRecipe } from './owner-scope';

const LIST_SELECT = ['id', 'title', 'summary', 'servings', 'prepMinutes', 'category', 'isFavorite'] as const;
const DETAIL_SELECT = [...LIST_SELECT, 'steps'] as const;
const INGREDIENT_SELECT = ['id', 'name', 'amount', 'unit', 'position'] as const;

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
			const row = await tx.orm.public.Recipe.select(...LIST_SELECT).create({
				id: recipeId,
				userId,
				title: draft.title,
				summary: draft.summary,
				servings: draft.servings,
				prepMinutes: draft.prepMinutes,
				category: null,
				isFavorite: false,
				steps: draft.steps
			});
			for (let position = 0; position < draft.ingredients.length; position++) {
				const ingredient = draft.ingredients[position];
				await tx.orm.public.RecipeIngredient.create({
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
	return db.orm.public.Recipe.select(...LIST_SELECT)
		.where((r) => r.userId.eq(userId))
		.orderBy((r) => r.title.asc())
		.all();
}

// Owner-scoped detail; the userId filter in the query means a foreign id returns null.
export async function getRecipeForUser(
	userId: string,
	recipeId: string
): Promise<RecipeDetail | null> {
	const recipe = await ownedRecipe(userId, recipeId).select(...DETAIL_SELECT).first();
	if (!recipe) return null;
	const ingredients = await db.orm.public.RecipeIngredient.select(...INGREDIENT_SELECT)
		.where({ recipeId })
		.orderBy((ingredient) => ingredient.position.asc())
		.all();

	return {
		id: recipe.id,
		title: recipe.title,
		summary: recipe.summary,
		servings: recipe.servings,
		prepMinutes: recipe.prepMinutes,
		category: recipe.category,
		isFavorite: recipe.isFavorite,
		ingredients: ingredients.map((ing) => ({
			id: ing.id,
			name: ing.name,
			amount: ing.amount,
			unit: ing.unit,
			position: ing.position
		})),
		steps: recipeStepsSchema.parse(recipe.steps ?? [])
	};
}

/** Updates private favorite metadata without coupling it to full recipe edits. */
export async function setRecipeFavoriteForUser(
	userId: string,
	recipeId: string,
	isFavorite: boolean
): Promise<RecipeListItem | null> {
	return db.orm.public.Recipe.select(...LIST_SELECT)
		.where({ id: recipeId, userId })
		.update({ isFavorite });
}

/**
 * Owner-scoped recipe edit. Transactional: updates the row's own fields, then
 * replaces the whole ingredient set (the ORM has no nested upsert) so a partial
 * edit can't leave stale ingredients behind. Returns the refreshed detail, or `null`
 * when the recipe isn't owned by the user (the `where({ id, userId })` update matches
 * nothing) — the caller maps that to a 404.
 */
export async function updateRecipeForUser(
	userId: string,
	recipeId: string,
	input: RecipeEditInput
): Promise<RecipeDetail | null> {
	const ok = await db.transaction(async (tx) => {
		const row = await tx.orm.public.Recipe.where({ id: recipeId, userId }).update({
			title: input.title,
			summary: input.summary,
			servings: input.servings,
			prepMinutes: input.prepMinutes,
			steps: input.steps
		});
		if (!row) return false;

		// deleteAndCount() removes ALL matching rows; delete() would drop only the first.
		await tx.orm.public.RecipeIngredient.where({ recipeId }).deleteAndCount();
		for (let position = 0; position < input.ingredients.length; position++) {
			const ingredient = input.ingredients[position];
			await tx.orm.public.RecipeIngredient.create({
				id: crypto.randomUUID(),
				recipeId,
				name: ingredient.name,
				amount: ingredient.amount ?? null,
				unit: ingredient.unit ?? null,
				position
			});
		}
		return true;
	});

	return ok ? getRecipeForUser(userId, recipeId) : null;
}

/**
 * Owner-scoped delete. Returns `false` when the recipe isn't the user's (so the
 * caller can 404 rather than silently succeed). Ingredients are removed by the
 * `RecipeIngredient -> Recipe` FK cascade.
 */
export async function deleteRecipeForUser(userId: string, recipeId: string): Promise<boolean> {
	const existing = await ownedRecipe(userId, recipeId).first();
	if (!existing) return false;
	await ownedRecipe(userId, recipeId).delete();
	return true;
}
