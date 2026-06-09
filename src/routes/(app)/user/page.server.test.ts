/// <reference types="bun" />
// Unit test for the `deleteAccount` form action's control flow: unauthenticated
// and bad-input requests fail before any auth call; a rejected password maps to
// fail(400); success redirects to /login?deleted=1. The real deletion + cascade
// is proven separately in src/lib/server/auth/delete-user.test.ts.
//
// `$lib/server/auth` is mocked so we drive `deleteUser`'s outcome and avoid its
// `$app/server` import (Vite-only). mock.module leaks across a `bun test` run,
// but only `+page.server` files import this module, so the stub is contained.

import { describe, test, expect, mock } from 'bun:test';
import { APIError } from 'better-auth/api';

let deleteUserImpl: (args: any) => Promise<unknown> = async () => ({});

mock.module('$lib/server/auth', () => ({
	auth: { api: { deleteUser: (args: any) => deleteUserImpl(args) } }
}));

const { actions } = await import('./+page.server.ts');
const deleteAccount = (actions as any).deleteAccount;

function event(password: string | null, user: unknown) {
	const body = new URLSearchParams();
	if (password !== null) body.set('password', password);
	return {
		request: new Request('http://localhost/user?/deleteAccount', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		locals: { user, locale: 'en' }
	} as any;
}

const USER = { id: 'u1', email: 'u1@test.local' };

describe('deleteAccount action', () => {
	test('returns 401 when unauthenticated and never calls deleteUser', async () => {
		let called = false;
		deleteUserImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await deleteAccount(event('any', null));
		expect(result.status).toBe(401);
		expect(result.data.deleteError).toBe('Not signed in.');
		expect(called).toBe(false);
	});

	test('returns 400 on empty password without calling deleteUser', async () => {
		let called = false;
		deleteUserImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await deleteAccount(event('', USER));
		expect(result.status).toBe(400);
		expect(result.data.deleteError).toBe('Password is required.');
		expect(called).toBe(false);
	});

	test('maps a rejected password to fail(400) with the API message', async () => {
		deleteUserImpl = async () => {
			throw new APIError('BAD_REQUEST', { message: 'Invalid password' });
		};

		const result: any = await deleteAccount(event('wrong-pw', USER));
		expect(result.status).toBe(400);
		expect(result.data.deleteError).toBe('Invalid password');
	});

	test('redirects to /login?deleted=1 on success', async () => {
		let receivedBody: unknown;
		deleteUserImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		try {
			await deleteAccount(event('correct-pw', USER));
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303);
			expect(e.location).toBe('/login?deleted=1');
		}
		// The typed password is forwarded to Better Auth for verification.
		expect(receivedBody).toEqual({ password: 'correct-pw' });
	});

	test('rethrows non-APIError failures', async () => {
		deleteUserImpl = async () => {
			throw new Error('db exploded');
		};

		await expect(deleteAccount(event('correct-pw', USER))).rejects.toThrow('db exploded');
	});
});
