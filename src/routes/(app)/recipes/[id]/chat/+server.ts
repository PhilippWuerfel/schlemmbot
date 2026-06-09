import { error, type RequestHandler } from '@sveltejs/kit';
import { chatSendInput } from '$lib/schemas/chat';
import { requireUser } from '$lib/server/auth/requireUser';
import { getRecipeForUser } from '$lib/server/models/recipe';
import { getForUser } from '$lib/server/models/userPreferences';
import * as conversation from '$lib/server/models/conversation';
import { streamChat, type ChatStream } from '$lib/server/ai/chat';

/**
 * Per-recipe chat. Streaming, so it's an endpoint (not a remote function), with the
 * same guardrails: requireUser → validate → owner-scoped recipe (404 if foreign) →
 * AI → owner-scoped persistence. The client posts only the new user message; the
 * server owns history (loaded + windowed) so it can't be spoofed.
 *
 * NDJSON events: {type:"text",delta} · {type:"propose",changeSummary} ·
 * {type:"done",proposal,mock} · {type:"error",message}. Both turns are persisted
 * together once the stream completes (user then assistant), so a failed turn leaves
 * no unpaired user message that would break role alternation on the next request.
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
	const locale = prefs?.language ?? locals.locale;

	const conversationId = await conversation.getOrCreateConversation(userId, recipeId);
	const history = conversation.windowForPrompt(await conversation.listMessages(conversationId));

	let stream: ChatStream;
	try {
		stream = streamChat(recipe, prefs, [...history, { role: 'user', content: message }], locale);
	} catch {
		error(503, 'Chat is temporarily unavailable. Please try again.');
	}

	const encoder = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		async start(controller) {
			const send = (event: unknown) =>
				controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
			try {
				for await (const event of stream.events) send(event);
				const [text, proposal] = await Promise.all([stream.text, stream.proposal]);
				// Persist the exchange only after a successful stream — user then assistant,
				// so a failed turn never leaves an unpaired user message behind.
				await conversation.appendMessage(conversationId, 'user', message);
				const assistantContent = text || (proposal ? `Suggested an edit: ${proposal}` : '');
				if (assistantContent) {
					await conversation.appendMessage(conversationId, 'assistant', assistantContent);
				}
				send({ type: 'done', proposal, mock: stream.mock });
			} catch {
				send({ type: 'error', message: 'Chat failed. Please try again.' });
			} finally {
				controller.close();
			}
		}
	});

	return new Response(body, {
		headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' }
	});
};
