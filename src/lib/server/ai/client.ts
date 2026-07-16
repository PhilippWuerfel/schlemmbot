import { streamText, Output } from 'ai';
import { buildSystem, buildUser } from './prompt';
import { mockRecipeStream } from './mock';
import { hasApiKey, recipeModel } from './provider';
import { recipeDraftsSchema } from './schema';
import type { GenerateContext, RecipeStream } from './types';
import { assertSuccessfulFinish } from './completion';

/**
 * Turn inventory + preferences + intent into validated recipe drafts, streamed.
 * Fully provider-agnostic: the only vendor-specific value is `recipeModel` from
 * provider.ts. With no API key we return a mock stream so dev/agent mode works
 * offline; otherwise the AI SDK validates the model's output against the same
 * schema the rest of the app trusts.
 *
 * Structured output uses the v6 API — `streamText` + `Output.object` (the
 * `generateObject`/`streamObject` helpers are deprecated). `partialOutputStream`
 * surfaces the recipes as they fill in (display-only); `output` resolves to the
 * final, schema-validated object, which is the only thing the endpoint persists.
 */
export function streamRecipes(ctx: GenerateContext): RecipeStream {
	if (!hasApiKey) return mockRecipeStream(ctx);

	const result = streamText({
		model: recipeModel,
		output: Output.object({ schema: recipeDraftsSchema }),
		system: buildSystem(),
		prompt: buildUser(ctx)
	});

	return {
		partialObjectStream: result.partialOutputStream,
		recipes: Promise.resolve(result.output).then((object) => object.recipes),
		completion: Promise.resolve(result.finishReason).then((reason) => {
			assertSuccessfulFinish(reason, 'Recipe generation');
		}),
		mock: false
	};
}
