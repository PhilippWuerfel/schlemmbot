/// <reference types="bun" />
// Unit test for the recipes route guard. The route imports auth (→ `$app/server`,
// Vite-only) and the recipe model at module load, so we stub both before importing
// it — this isolates the load's auth check from the DB and the Vite runtime.

import { describe, test, expect, mock } from 'bun:test';

mock.module('$lib/server/auth', () => ({ auth: {} }));
mock.module('$lib/server/models/recipe', () => ({
	listRecipesForUser: async () => [{ id: 'recipe-1' }]
}));

const { load } = await import('./+page.server.ts');

// Minimal event: the load only touches locals.user (+ request for the logout action).
const event = (user: unknown) => ({ locals: { user }, request: new Request('http://localhost/') });

describe('recipes route guard', () => {
	test('redirects to /login when unauthenticated', async () => {
		try {
			await load(event(null) as any);
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303); // SvelteKit Redirect, not a real error
			expect(e.location).toBe('/login');
		}
	});

	test('returns the user’s recipes when authenticated', async () => {
		const result: any = await load(event({ id: 'user-1' }) as any);
		expect(result.recipes).toHaveLength(1);
	});
});
