import { error, type RequestHandler } from '@sveltejs/kit';
import { generateInput } from '$lib/schemas/cook';
import { requireUser } from '$lib/server/auth/requireUser';
import * as ai from '$lib/server/ai/client';
import type { RecipeStream } from '$lib/server/ai/types';
import * as inventory from '$lib/server/models/inventory';
import * as recipe from '$lib/server/models/recipe';
import * as preferences from '$lib/server/models/userPreferences';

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

	const [prefs, items] = await Promise.all([
		preferences.getForUser(userId),
		inventory.listForUser(userId)
	]);

	// The saved language preference wins; the request locale (cookie/Accept-Language)
	// is the fallback for a user who never set one explicitly.
	const locale = prefs?.language ?? locals.locale;

	let stream: RecipeStream;
	try {
		stream = ai.streamRecipes({ input, prefs, inventory: items, locale });
	} catch {
		error(503, 'Recipe generation is temporarily unavailable. Please try again.');
	}

	const encoder = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		async start(controller) {
			const send = (event: unknown) =>
				controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
			try {
				for await (const partial of stream.partialObjectStream) {
					send({ type: 'partial', recipes: partial?.recipes ?? [] });
				}
				const drafts = await stream.recipes;
				const created = await recipe.createAiRecipesForUser(userId, drafts);
				send({ type: 'done', recipes: created, mock: stream.mock });
			} catch {
				// Mid-stream failure: nothing was persisted (persistence is the last step).
				send({ type: 'error', message: 'Recipe generation failed. Please try again.' });
			} finally {
				controller.close();
			}
		}
	});

	return new Response(body, {
		headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' }
	});
};
