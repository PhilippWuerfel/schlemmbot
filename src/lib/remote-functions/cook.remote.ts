import { command } from '$app/server';
import { error } from '@sveltejs/kit';
import { generateInput } from '$lib/schemas/cook';
import { requireUser } from '$lib/server/auth/requireUser';
import * as ai from '$lib/server/ai/client';
import type { GenerateResult } from '$lib/server/ai/types';
import * as inventory from '$lib/server/models/inventory';
import * as recipe from '$lib/server/models/recipe';
import * as preferences from '$lib/server/models/userPreferences';

/**
 * Generate recipes from the user's intent, inventory, and preferences, then
 * persist them. Thin handler: validate (generateInput) → session (requireUser) →
 * load owner-scoped context → AI service → owner-scoped insert. A provider
 * failure surfaces as a clean 503 — we never leak provider internals.
 */
export const generateRecipes = command(generateInput, async (input) => {
	const userId = requireUser().id;

	const prefs = await preferences.getForUser(userId);
	const items = await inventory.listForUser(userId);

	let result: GenerateResult;
	try {
		result = await ai.generateRecipes({ input, prefs, inventory: items });
	} catch {
		error(503, 'Recipe generation is temporarily unavailable. Please try again.');
	}

	const recipes = await recipe.createAiRecipesForUser(userId, result.recipes);
	return { recipes, mock: result.mock };
});
