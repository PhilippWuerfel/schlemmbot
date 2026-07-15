/// <reference types="bun" />
// Unit test for the register form action's control flow: invalid input fails with
// a localized message before any auth call; an APIError maps to fail(400); success
// redirects to /recipes. Sign-up itself is proven against a live DB in
// src/lib/server/auth/adapter.test.ts.
//
// `$lib/server/auth` is mocked so we drive `signUpEmail`'s outcome and avoid the
// Vite-only `$app/server` import. mock.module leaks across a `bun test` run, but
// only +page.server files import this module, so the stub is contained.

import { describe, test, expect, mock } from 'bun:test';
import { APIError } from 'better-auth/api';

let signUpImpl: (args: any) => Promise<unknown> = async () => ({});

mock.module('$lib/server/auth', () => ({
	auth: { api: { signUpEmail: (args: any) => signUpImpl(args) } }
}));

const { actions } = await import('./+page.server.ts');
const register = (actions as any).default;

function event(fields: Record<string, string | null>) {
	const body = new URLSearchParams();
	for (const [k, v] of Object.entries(fields)) if (v !== null) body.set(k, v);
	return {
		request: new Request('http://localhost/register', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		locals: { locale: 'en' },
		url: new URL('http://localhost/register')
	} as any;
}

const VALID = {
	name: 'Demo',
	email: 'demo@x.test',
	password: 'secret-pw',
	confirmPassword: 'secret-pw'
};

describe('register action', () => {
	test('fails on missing name without calling signUpEmail', async () => {
		let called = false;
		signUpImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await register(event({ ...VALID, name: '' }));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('Name is required.');
		expect(called).toBe(false);
	});

	test('fails on too-short password without calling signUpEmail', async () => {
		let called = false;
		signUpImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await register(event({ ...VALID, password: 'short', confirmPassword: 'short' }));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('Password must be at least 8 characters.');
		expect(called).toBe(false);
	});

	test('fails when confirmation does not match', async () => {
		let called = false;
		signUpImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await register(event({ ...VALID, confirmPassword: 'different-pw' }));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('Passwords do not match.');
		expect(called).toBe(false);
	});

	test('maps an APIError to fail(400) with its message', async () => {
		signUpImpl = async () => {
			throw new APIError('BAD_REQUEST', { message: 'User already exists' });
		};

		const result: any = await register(event(VALID));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('User already exists');
	});

	test('redirects to /recipes on success and forwards name/email/password', async () => {
		let receivedBody: any;
		signUpImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		try {
			await register(event(VALID));
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303);
			expect(e.location).toBe('/recipes');
		}
		expect(receivedBody).toEqual({ name: 'Demo', email: 'demo@x.test', password: 'secret-pw' });
	});

	test('redirects to a valid internal next path and rejects an external one', async () => {
		signUpImpl = async () => ({});
		for (const [target, expected] of [['/s/token', '/s/token'], ['//evil.test', '/recipes']]) {
			const requestEvent = event(VALID);
			requestEvent.url = new URL(`http://localhost/register?next=${encodeURIComponent(target)}`);
			try { await register(requestEvent); } catch (error: any) { expect(error.location).toBe(expected); }
		}
	});

	test('rethrows non-APIError failures', async () => {
		signUpImpl = async () => {
			throw new Error('db exploded');
		};

		await expect(register(event(VALID))).rejects.toThrow('db exploded');
	});
});
