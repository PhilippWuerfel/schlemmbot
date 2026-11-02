/// <reference types="bun" />
// Guard test for the (auth) group layout: signed-in visitors are bounced to the
// app; signed-out visitors fall through to login/register.

import { describe, test, expect } from 'bun:test';

const { load } = await import('./+layout.server.ts');

const event = (user: unknown) => ({ locals: { user }, url: new URL('http://localhost/login') });

describe('(auth) layout guard', () => {
	test('redirects to /recipes when already signed in', async () => {
		try {
			await load(event({ id: 'user-1' }) as any);
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303);
			expect(e.location).toBe('/recipes');
		}
	});

	test('falls through when unauthenticated', async () => {
		const result = await load(event(null) as any);
		expect(result).toEqual({});
	});
});
