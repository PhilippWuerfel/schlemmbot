import { command } from '$app/server';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '$lib/server/auth/requireUser';
import * as recipeShare from '$lib/server/models/recipeShare';

const recipeIdSchema = z.string().min(1);
const tokenSchema = z.string().uuid();

export const getOrCreateRecipeShare = command(recipeIdSchema, async (recipeId) => {
	const token = await recipeShare.getOrCreateForUser(requireUser().id, recipeId);
	if (!token) error(404, 'Recipe not found');
	return { token };
});

export const revokeRecipeShare = command(recipeIdSchema, async (recipeId) => {
	const revoked = await recipeShare.revokeForUser(requireUser().id, recipeId);
	if (!revoked) error(404, 'Recipe not found');
});

export const importSharedRecipe = command(tokenSchema, async (token) => {
	const recipeId = await recipeShare.importSharedRecipeForUser(requireUser().id, token);
	if (!recipeId) error(404, 'Recipe not found');
	return { recipeId };
});
