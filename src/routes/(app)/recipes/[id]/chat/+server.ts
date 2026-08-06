import { error, type RequestHandler } from '@sveltejs/kit';
import { chatSendInput } from '$lib/schemas/chat';
import { requireUser } from '$lib/server/auth/requireUser';
import { resolveAiLocale } from '$lib/i18n/locales';
import { ndjsonResponse } from '$lib/server/ndjson';
import { getRecipeForUser } from '$lib/server/models/recipe';
import { getForUser } from '$lib/server/models/userPreferences';
import * as conversation from '$lib/server/models/conversation';
import { streamChat, type ChatStream } from '$lib/server/ai/chat';
import type { ChatStreamEvent } from '$lib/stream-events';
import { reportUnexpectedError } from '$lib/server/monitoring';

/**
 * Per-recipe chat. Streaming, so it's an endpoint (not a remote function), with the
 * same guardrails: requireUser → validate → owner-scoped recipe (404 if foreign) →
 * AI → owner-scoped persistence. The client posts only the new user message; the
 * server owns history (loaded + windowed) so it can't be spoofed.
 *
 * NDJSON events: {type:"text",delta} · {type:"done"} · {type:"error",message}.
 * Both turns are persisted together once the stream completes (user then assistant),
 * so a failed turn leaves no unpaired user message that would break role alternation
 * on the next request.
 */
export const POST: RequestHandler = async ({ request, params, locals }) => {
	const userId = requireUser().id;
	const recipeId = params.id as string;

	const parsed = chatSendInput.safeParse(await request.json().catch(() => null));
	if (!parsed.success) error(400, 'Invalid request.');
	const { message } = parsed.data;

	const recipe = await getRecipeForUser(userId, recipeId);
	if (!recipe) error(404, 'Recipe not found');
	const prefs = await getForUser(userId);
	const locale = resolveAiLocale(prefs, locals.locale);

	const conversationId = await conversation.getOrCreateConversation(userId, recipeId);
	const history = conversation.windowForPrompt(await conversation.listMessages(conversationId));

	let stream: ChatStream;
	try {
		stream = streamChat(recipe, prefs, [...history, { role: 'user', content: message }], locale);
	} catch (cause) {
		reportUnexpectedError(cause);
		error(503, 'Chat is temporarily unavailable. Please try again.');
	}

	return ndjsonResponse<ChatStreamEvent>(async (send) => {
		try {
			for await (const event of stream.events) send(event);
			const text = await stream.text;
			// Persist the exchange only after a successful stream — user then assistant,
			// so a failed turn never leaves an unpaired user message behind.
			await conversation.appendExchange(conversationId, message, text);
			send({ type: 'done' });
		} catch (cause) {
			reportUnexpectedError(cause);
			send({ type: 'error', message: 'Chat failed. Please try again.' });
		}
	});
};
