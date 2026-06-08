import { generateObject } from 'ai';
import { buildSystem, buildUser } from './prompt';
import { mockRecipes } from './mock';
import { hasApiKey, recipeModel } from './provider';
import { recipeDraftsSchema } from './schema';
import type { GenerateContext, GenerateResult } from './types';

/**
 * Turn inventory + preferences + intent into validated recipe drafts. Fully
 * provider-agnostic: the only vendor-specific value is `recipeModel` from
 * provider.ts. With no API key set we return mock drafts so dev/agent mode works
 * offline; otherwise the AI SDK validates the model's output against the same
 * schema the rest of the app trusts.
 */
export async function generateRecipes(ctx: GenerateContext): Promise<GenerateResult> {
	if (!hasApiKey) return { recipes: mockRecipes(ctx), mock: true };

	const { object } = await generateObject({
		model: recipeModel,
		schema: recipeDraftsSchema,
		system: buildSystem(),
		prompt: buildUser(ctx)
	});

	return { recipes: object.recipes, mock: false };
}
