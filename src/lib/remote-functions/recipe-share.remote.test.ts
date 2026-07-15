/// <reference types="bun" />

import { describe, expect, mock, test } from 'bun:test';

const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });
mock.module('$app/server', () => ({
	command: (_schema: any, fn: any) => fn,
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

const { getOrCreateRecipeShare, importSharedRecipe, revokeRecipeShare } = await import('./recipe-share.remote.ts');

describe('recipe share commands — auth enforcement', () => {
	test('all commands reject unauthenticated callers', async () => {
		setLocals(null);
		for (const call of [
			() => (getOrCreateRecipeShare as any)('recipe'),
			() => (revokeRecipeShare as any)('recipe'),
			() => (importSharedRecipe as any)('ec8d552d-9a0a-44f0-a0e5-6fd0d80b9d6f')
		]) {
			try {
				await call();
				throw new Error('expected 401');
			} catch (error: any) {
				expect(error.status).toBe(401);
			}
		}
	});
});
