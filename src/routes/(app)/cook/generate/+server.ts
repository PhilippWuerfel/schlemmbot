import { error, type RequestHandler } from '@sveltejs/kit';
import { generateInput } from '$lib/schemas/cook';
import { requireUser } from '$lib/server/auth/requireUser';
import { resolveAiLocale } from '$lib/i18n/locales';
import { ndjsonResponse } from '$lib/server/ndjson';
import * as ai from '$lib/server/ai/client';
import type { RecipeStream } from '$lib/server/ai/types';
import * as inventory from '$lib/server/models/inventory';
import * as recipe from '$lib/server/models/recipe';
import * as preferences from '$lib/server/models/userPreferences';
import {
	generationPartialEvent,
	type GenerationStreamEvent
} from '$lib/stream-events';
import { reportUnexpectedError } from '$lib/server/monitoring';

/**
 * Streaming recipe generation. The streaming sibling of the old `generateRecipes`
 * command (remote functions cannot stream): same guardrails — validate
 * (generateInput) → requireUser → owner-scoped context → AI service → owner-scoped
 * insert — but the recipes are streamed as they fill in, then persisted once the
 * final, validated set arrives.
 *
 * Wire protocol is newline-delimited JSON, one event per line:
 *   {"type":"partial","recipes":[...]}   repeated, display-only
 *   {"type":"done","recipes":[...],"mock":bool}   persisted RecipeListItems
 *   {"type":"error","message":"..."}              mid-stream failure
 *
 * Persistence happens only after the stream completes, so a failure persists
 * nothing. A failure to even start the stream maps to a clean 503.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const userId = requireUser().id;

	const parsed = generateInput.safeParse(await request.json().catch(() => null));
	if (!parsed.success) error(400, 'Invalid request.');
	const input = parsed.data;

	const [storedPreferences, items] = await Promise.all([
		preferences.getForUser(userId),
		inventory.listForUser(userId)
	]);

	// Cooking preferences come entirely from the validated request snapshot. The
	// persisted row is read only because language remains a global profile setting.
	const locale = resolveAiLocale(storedPreferences, locals.locale);

	let stream: RecipeStream;
	try {
		stream = ai.streamRecipes({ input, inventory: items, locale });
	} catch (cause) {
		reportUnexpectedError(cause);
		error(503, 'Recipe generation is temporarily unavailable. Please try again.');
	}

	return ndjsonResponse<GenerationStreamEvent>(async (send) => {
		try {
			for await (const partial of stream.partialObjectStream) {
				if (partial.recipes === undefined) continue;
				send(generationPartialEvent.parse({ type: 'partial', recipes: partial.recipes }));
			}
			const [drafts] = await Promise.all([stream.recipes, stream.completion]);
			const created = await recipe.createAiRecipesForUser(userId, drafts);
			send({ type: 'done', recipes: created, mock: stream.mock });
		} catch (cause) {
			// Mid-stream failure: nothing was persisted (persistence is the last step).
			reportUnexpectedError(cause);
			send({ type: 'error', message: 'Recipe generation failed. Please try again.' });
		}
	});
};
