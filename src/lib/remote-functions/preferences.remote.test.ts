/// <reference types="bun" />
// Unauthenticated calls to savePreferences must error(401) before any model
// access. Same stubbing approach as inventory.remote.test.ts: $app/server is
// Vite-only, so query/command unwrap to the raw handler and getRequestEvent
// feeds controlled locals.

import { describe, test, expect, mock } from 'bun:test';

// requireUser binds getRequestEvent from whichever test file loads it first, so the
// active locals must live on a shared global (a per-file closure wouldn't reach the
// cached requireUser). Every $app/server stub follows this same shape.
const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

mock.module('$app/server', () => ({
	query: (fn: any) => fn,
	command: (_schema: any, fn: any) => fn,
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));

const { savePreferences } = await import('./preferences.remote.ts');

describe('preferences remote function — auth enforcement', () => {
	test('savePreferences throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (savePreferences as any)({ allergies: [] });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});
});
