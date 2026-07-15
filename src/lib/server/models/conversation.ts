import type { ChatRole } from '$lib/schemas/chat';
import type { ChatMessageDto } from '$lib/recipes/types';
import { db } from '../db';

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
	} catch {
		// Lost the create race: a concurrent request inserted the (userId, recipeId)
		// row between our select and create, and the @@unique blocked the duplicate.
		// Re-read the winner instead of surfacing the constraint error.
		const winner = await db.orm.public.Conversation.select('id').where({ userId, recipeId }).first();
		if (!winner) throw new Error('Failed to create conversation');
		return winner.id;
	}
}

export async function listMessages(conversationId: string): Promise<ChatMessageDto[]> {
	const rows = await db.orm.public.Message.select('id', 'role', 'content')
		.where({ conversationId })
		.orderBy((m) => m.createdAt.asc())
		.all();
	return rows.map((r) => ({ id: r.id, role: r.role as ChatRole, content: r.content }));
}

/** Owner-scoped transcript for the recipe; `[]` when no conversation exists yet. */
export async function getMessagesForRecipe(
	userId: string,
	recipeId: string
): Promise<ChatMessageDto[]> {
	const conv = await db.orm.public.Conversation.select('id').where({ userId, recipeId }).first();
	return conv ? listMessages(conv.id) : [];
}

export async function appendMessage(
	conversationId: string,
	role: ChatRole,
	content: string
): Promise<void> {
	await db.orm.public.Message.create({ id: crypto.randomUUID(), conversationId, role, content });
}

/** Map stored messages to the windowed `{ role, content }[]` the model prompt uses. */
export function windowForPrompt(messages: ChatMessageDto[]): Array<{ role: ChatRole; content: string }> {
	return messages.slice(-HISTORY_WINDOW).map((m) => ({ role: m.role, content: m.content }));
}
