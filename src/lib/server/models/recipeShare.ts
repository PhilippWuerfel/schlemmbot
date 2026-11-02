import type { SharedRecipe } from '$lib/recipes/types';
import { recipeStepsSchema } from '$lib/schemas/recipe';
import { db } from '../db';
import { ownedRecipe } from './owner-scope';
import { isExpectedUniqueViolation } from '../sql-errors';

const RECIPE_SELECT = ['id', 'title', 'summary', 'servings', 'prepMinutes', 'category', 'steps'] as const;
const INGREDIENT_SELECT = ['name', 'amount', 'unit', 'position'] as const;

function toSharedRecipe(recipe: {
	id: string;
	title: string;
	summary: string | null;
	servings: number;
	prepMinutes: number | null;
	category: string | null;
	steps: unknown;
}, ingredients: Array<{
	name: string;
	amount: number | null;
	unit: string | null;
	position: number;
}>): SharedRecipe {
	return {
		id: recipe.id,
		title: recipe.title,
		summary: recipe.summary,
		servings: recipe.servings,
		prepMinutes: recipe.prepMinutes,
		category: recipe.category,
		steps: recipeStepsSchema.parse(recipe.steps ?? []),
		ingredients: ingredients.map((ingredient) => ({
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
	return (await db.orm.public.RecipeShare.select('id').where({ recipeId }).first())?.id ?? null;
}

export async function getOrCreateForUser(userId: string, recipeId: string): Promise<string | null> {
	const recipe = await ownedRecipe(userId, recipeId).select('id').first();
	if (!recipe) return null;

	const existing = await db.orm.public.RecipeShare.select('id').where({ recipeId }).first();
	if (existing) return existing.id;

	const id = crypto.randomUUID();
	try {
		await db.orm.public.RecipeShare.create({ id, recipeId });
		return id;
	} catch (error) {
		if (
			!isExpectedUniqueViolation(error, 'recipeShare', 'recipeShare_recipeId_key')
		) {
			throw error;
		}
		const winner = await db.orm.public.RecipeShare.select('id').where({ recipeId }).first();
		if (!winner) throw new Error('Failed to read recipe share created concurrently', { cause: error });
		return winner.id;
	}
}

export async function revokeForUser(userId: string, recipeId: string): Promise<boolean> {
	const recipe = await ownedRecipe(userId, recipeId).select('id').first();
	if (!recipe) return false;
	await db.orm.public.RecipeShare.where({ recipeId }).deleteAndCount();
	return true;
}

export async function getSharedRecipe(token: string): Promise<SharedRecipe | null> {
	const share = await db.orm.public.RecipeShare.select('recipeId').where({ id: token }).first();
	if (!share) return null;
	const recipe = await db.orm.public.Recipe.select(...RECIPE_SELECT).where({ id: share.recipeId }).first();
	if (!recipe) return null;
	const ingredients = await db.orm.public.RecipeIngredient.select(...INGREDIENT_SELECT)
		.where({ recipeId: recipe.id })
		.orderBy((ingredient) => ingredient.position.asc())
		.all();
	return toSharedRecipe(recipe, ingredients);
}

export async function importSharedRecipeForUser(
	userId: string,
	token: string
): Promise<string | null> {
	return db.transaction(async (tx) => {
		const share = await tx.orm.public.RecipeShare.select('recipeId').where({ id: token }).first();
		if (!share) return null;

		const recipe = await tx.orm.public.Recipe.select(...RECIPE_SELECT).where({ id: share.recipeId }).first();
		if (!recipe) return null;
		const ingredients = await tx.orm.public.RecipeIngredient.select(...INGREDIENT_SELECT)
			.where({ recipeId: recipe.id })
			.orderBy((ingredient) => ingredient.position.asc())
			.all();
		const source = toSharedRecipe(recipe, ingredients);
		const id = crypto.randomUUID();
		await tx.orm.public.Recipe.create({
			id,
			userId,
			title: source.title,
			summary: source.summary,
			servings: source.servings,
			prepMinutes: source.prepMinutes,
			category: source.category,
			isFavorite: false,
			steps: source.steps
		});
		for (const ingredient of source.ingredients) {
			await tx.orm.public.RecipeIngredient.create({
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
