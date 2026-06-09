import { command, getRequestEvent } from '$app/server';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { recipeEditInput } from '$lib/schemas/recipe';
import { requireUser } from '$lib/server/auth/requireUser';
import * as recipe from '$lib/server/models/recipe';
import { getForUser } from '$lib/server/models/userPreferences';
import * as conversation from '$lib/server/models/conversation';
import { proposeEdit as generateProposal } from '$lib/server/ai/edit';

/**
 * Recipe management + chat-driven edits. Non-streaming, so they stay remote functions
 * (only streaming generation/chat use endpoints). All are owner-scoped via the model:
 * a recipe the user doesn't own surfaces as a clean 404, never a silent no-op.
 */
export const updateRecipe = command(
	z.object({ id: z.string().min(1), draft: recipeEditInput }),
	async ({ id, draft }) => {
		const updated = await recipe.updateRecipeForUser(requireUser().id, id, draft);
		if (!updated) error(404, 'Recipe not found');
		return updated;
	}
);

export const deleteRecipe = command(z.string().min(1), async (id) => {
	const ok = await recipe.deleteRecipeForUser(requireUser().id, id);
	if (!ok) error(404, 'Recipe not found');
});

/** Save a chat-proposed edit (or any edit) as a NEW, independent recipe. */
export const createRecipe = command(recipeEditInput, (input) =>
	recipe.createRecipeForUser(requireUser().id, input)
);

/**
 * Step two of the chat-driven edit: the stronger model rewrites the full recipe from
 * the change summary + the (server-owned, windowed) conversation. Returns a validated
 * proposal — NOT persisted; the user reviews and confirms in the UI. A provider
 * failure maps to a clean 503.
 */
export const proposeEdit = command(
	z.object({ id: z.string().min(1), changeSummary: z.string().trim().min(1).max(500) }),
	async ({ id, changeSummary }) => {
		const userId = requireUser().id;
		const target = await recipe.getRecipeForUser(userId, id);
		if (!target) error(404, 'Recipe not found');
		const prefs = await getForUser(userId);
		const locale = prefs?.language ?? getRequestEvent().locals.locale;
		const convo = conversation.windowForPrompt(
			await conversation.getMessagesForRecipe(userId, id)
		);
		try {
			return await generateProposal(target, prefs, changeSummary, convo, locale);
		} catch {
			error(503, 'Could not prepare a suggestion. Please try again.');
		}
	}
);
