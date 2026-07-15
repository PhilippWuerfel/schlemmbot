import type { SharedRecipe } from '$lib/recipes/types';
import { recipeStepsSchema } from '$lib/schemas/recipe';
import { db } from '../db';
import { ownedRecipe } from './owner-scope';

function toSharedRecipe(recipe: {
	id: string;
	title: string;
	summary: string | null;
	servings: number;
	prepMinutes: number | null;
	category: string | null;
	steps: unknown;
	ingredients: Array<{
		name: string;
		amount: number | null;
		unit: string | null;
		position: number;
	}>;
}): SharedRecipe {
	return {
		id: recipe.id,
		title: recipe.title,
		summary: recipe.summary,
		servings: recipe.servings,
		prepMinutes: recipe.prepMinutes,
		category: recipe.category,
		steps: recipeStepsSchema.parse(recipe.steps ?? []),
		ingredients: recipe.ingredients.map((ingredient) => ({
			name: ingredient.name,
			amount: ingredient.amount,
			unit: ingredient.unit,
			position: ingredient.position
		}))
	};
}

export async function getForUser(userId: string, recipeId: string): Promise<string | null> {
	const recipe = await ownedRecipe(userId, recipeId).select('id').first();
	if (!recipe) return null;
	return (await db.orm.RecipeShare.select('id').where({ recipeId }).first())?.id ?? null;
}

export async function getOrCreateForUser(userId: string, recipeId: string): Promise<string | null> {
	const recipe = await ownedRecipe(userId, recipeId).select('id').first();
	if (!recipe) return null;

	const existing = await db.orm.RecipeShare.select('id').where({ recipeId }).first();
	if (existing) return existing.id;

	const id = crypto.randomUUID();
	try {
		await db.orm.RecipeShare.create({ id, recipeId });
		return id;
	} catch {
		const winner = await db.orm.RecipeShare.select('id').where({ recipeId }).first();
		if (!winner) throw new Error('Failed to create recipe share');
		return winner.id;
	}
}

export async function revokeForUser(userId: string, recipeId: string): Promise<boolean> {
	const recipe = await ownedRecipe(userId, recipeId).select('id').first();
	if (!recipe) return false;
	await db.orm.RecipeShare.where({ recipeId }).deleteCount();
	return true;
}

export async function getSharedRecipe(token: string): Promise<SharedRecipe | null> {
	const share = await db.orm.RecipeShare.where({ id: token })
		.include('recipe', (recipe) =>
			recipe.include('ingredients', (ingredient) => ingredient.orderBy((row) => row.position.asc()))
		)
		.first();
	return share ? toSharedRecipe(share.recipe) : null;
}

export async function importSharedRecipeForUser(
	userId: string,
	token: string
): Promise<string | null> {
	return db.transaction(async (tx) => {
		const share = await tx.orm.RecipeShare.where({ id: token })
			.include('recipe', (recipe) =>
				recipe.include('ingredients', (ingredient) => ingredient.orderBy((row) => row.position.asc()))
			)
			.first();
		if (!share) return null;

		const source = toSharedRecipe(share.recipe);
		const id = crypto.randomUUID();
		await tx.orm.Recipe.create({
			id,
			userId,
			title: source.title,
			summary: source.summary,
			servings: source.servings,
			prepMinutes: source.prepMinutes,
			category: source.category,
			steps: source.steps
		});
		for (const ingredient of source.ingredients) {
			await tx.orm.RecipeIngredient.create({
				id: crypto.randomUUID(),
				recipeId: id,
				name: ingredient.name,
				amount: ingredient.amount,
				unit: ingredient.unit,
				position: ingredient.position
			});
		}
		return id;
	});
}
