import { chatRole, type ChatRole } from '$lib/schemas/chat';
import type { ChatMessageDto } from '$lib/recipes/types';
import { db } from '../db';
import { isExpectedUniqueViolation } from '../sql-errors';

/**
 * Persisted per-recipe chat. One conversation per (user, recipe) — the
 * `@@unique([userId, recipeId])` in the contract makes `getOrCreate` an upsert by
 * that pair, and every accessor filters by `userId` so a caller can't reach another
 * user's transcript. Conversations + messages cascade away with the user or recipe.
 */

/** Last N turns sent to the model — bounds chat input cost as a transcript grows. */
const HISTORY_WINDOW = 20;

export async function getOrCreateConversation(userId: string, recipeId: string): Promise<string> {
	const existing = await db.orm.public.Conversation.select('id').where({ userId, recipeId }).first();
	if (existing) return existing.id;
	const id = crypto.randomUUID();
	try {
		await db.orm.public.Conversation.create({ id, userId, recipeId });
		return id;
	} catch (error) {
		if (
			!isExpectedUniqueViolation(
				error,
				'conversation',
				'conversation_userId_recipeId_key'
			)
		) {
			throw error;
		}
		// Lost the create race: a concurrent request inserted the (userId, recipeId)
		// row between our select and create, and the @@unique blocked the duplicate.
		// Re-read the winner instead of surfacing the constraint error.
		const winner = await db.orm.public.Conversation.select('id').where({ userId, recipeId }).first();
		if (!winner) throw new Error('Failed to read conversation created concurrently', { cause: error });
		return winner.id;
	}
}

export async function listMessages(conversationId: string): Promise<ChatMessageDto[]> {
	const rows = await db.orm.public.Message.select('id', 'role', 'content')
		.where({ conversationId })
		.orderBy((m) => m.createdAt.asc())
		.all();
	return rows.map((r) => ({ id: r.id, role: chatRole.parse(r.role), content: r.content }));
}

/** Owner-scoped transcript for the recipe; `[]` when no conversation exists yet. */
export async function getMessagesForRecipe(
	userId: string,
	recipeId: string
): Promise<ChatMessageDto[]> {
	const conv = await db.orm.public.Conversation.select('id').where({ userId, recipeId }).first();
	return conv ? listMessages(conv.id) : [];
}

export async function appendExchange(
	conversationId: string,
	userContent: string,
	assistantContent: string
): Promise<void> {
	if (!assistantContent.trim()) throw new Error('Assistant response is empty');
	const createdAt = new Date();
	await db.transaction(async (tx) => {
		await tx.orm.public.Message.create({
			id: crypto.randomUUID(),
			conversationId,
			role: 'user',
			content: userContent,
			createdAt: createdAt.toISOString()
		});
		await tx.orm.public.Message.create({
			id: crypto.randomUUID(),
			conversationId,
			role: 'assistant',
			content: assistantContent,
			createdAt: new Date(createdAt.getTime() + 1).toISOString()
		});
	});
}

/** Map stored messages to the windowed `{ role, content }[]` the model prompt uses. */
export function windowForPrompt(messages: ChatMessageDto[]): Array<{ role: ChatRole; content: string }> {
	return messages.slice(-HISTORY_WINDOW).map((m) => ({ role: m.role, content: m.content }));
}
