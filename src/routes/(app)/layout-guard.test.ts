/// <reference types="bun" />
// Guard test for the (app) group layout: redirect when unauthenticated, pass a
// safe user DTO when present.

import { describe, test, expect } from 'bun:test';

const { load } = await import('./+layout.server.ts');

const event = (user: unknown) => ({ locals: { user } });

describe('(app) layout guard', () => {
	test('redirects to /login when unauthenticated', async () => {
		try {
			await load(event(null) as any);
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303);
			expect(e.location).toBe('/login');
		}
	});

	test('returns a safe user DTO when authenticated', async () => {
		const result: any = await load(
			event({ id: 'user-1', name: 'Demo', email: 'demo@x.test', extraSecret: 'nope' }) as any
		);
		expect(result.user).toEqual({ id: 'user-1', name: 'Demo', email: 'demo@x.test' });
		expect(result.user).not.toHaveProperty('extraSecret');
		expect(result.emailVerified).toBe(false);
	});
});
