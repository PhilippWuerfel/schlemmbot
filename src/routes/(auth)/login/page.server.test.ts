/// <reference types="bun" />
// Unit test for the login form action's control flow: invalid input fails with a
// localized message before any auth call; an APIError maps to fail(400); success
// reconciles the saved locale and redirects to /recipes. Sign-in itself is proven
// against a live DB in src/lib/server/auth/adapter.test.ts.
//
// `$lib/server/auth` (and the locale reconciliation deps) are mocked so we drive
// `signInEmail`'s outcome and avoid the Vite-only `$app/server` import. mock.module
// leaks across a `bun test` run, but only +page.server files import these, so the
// stubs are contained.

import { describe, test, expect, mock } from 'bun:test';
import { APIError } from 'better-auth/api';

let signInImpl: (args: any) => Promise<unknown> = async () => ({ user: { id: 'u1' } });
let getForUserImpl: (id: string) => Promise<unknown> = async () => null;
let setLocaleArgs: unknown[] = [];

mock.module('$lib/server/auth', () => ({
	auth: { api: { signInEmail: (args: any) => signInImpl(args) } }
}));
mock.module('$lib/server/models/userPreferences', () => ({
	getForUser: (id: string) => getForUserImpl(id)
}));
mock.module('$lib/i18n/cookie', () => ({
	setLocaleCookie: (...args: unknown[]) => {
		setLocaleArgs = args;
	}
}));

const { actions } = await import('./+page.server.ts');
const login = (actions as any).default;

function event(fields: Record<string, string | null>) {
	const body = new URLSearchParams();
	for (const [k, v] of Object.entries(fields)) if (v !== null) body.set(k, v);
	return {
		request: new Request('http://localhost/login', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		cookies: { set: () => {} },
		locals: { locale: 'en' },
		url: new URL('http://localhost/login')
	} as any;
}

describe('login action', () => {
	test('fails on invalid email without calling signInEmail', async () => {
		let called = false;
		signInImpl = async () => {
			called = true;
			return { user: { id: 'u1' } };
		};

		const result: any = await login(event({ email: 'not-an-email', password: 'whatever' }));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('Enter a valid email address.');
		expect(called).toBe(false);
	});

	test('fails on empty password without calling signInEmail', async () => {
		let called = false;
		signInImpl = async () => {
			called = true;
			return { user: { id: 'u1' } };
		};

		const result: any = await login(event({ email: 'a@b.test', password: '' }));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('Password is required.');
		expect(called).toBe(false);
	});

	test('maps an APIError to fail(400) with its message', async () => {
		signInImpl = async () => {
			throw new APIError('UNAUTHORIZED', { message: 'Invalid email or password' });
		};

		const result: any = await login(event({ email: 'a@b.test', password: 'secret-pw' }));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('Invalid email or password');
	});

	test('redirects to /recipes on success', async () => {
		signInImpl = async () => ({ user: { id: 'u1' } });
		getForUserImpl = async () => null;

		try {
			await login(event({ email: 'a@b.test', password: 'secret-pw' }));
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303);
			expect(e.location).toBe('/recipes');
		}
	});

	test('redirects to a valid internal next path and rejects an external one', async () => {
		signInImpl = async () => ({ user: { id: 'u1' } });
		for (const [target, expected] of [['/s/token', '/s/token'], ['https://evil.test', '/recipes']]) {
			const requestEvent = event({ email: 'a@b.test', password: 'secret-pw' });
			requestEvent.url = new URL(`http://localhost/login?next=${encodeURIComponent(target)}`);
			try { await login(requestEvent); } catch (error: any) { expect(error.location).toBe(expected); }
		}
	});

	test('reconciles a saved locale into the cookie on success', async () => {
		signInImpl = async () => ({ user: { id: 'u1' } });
		getForUserImpl = async () => ({ language: 'de' });
		setLocaleArgs = [];

		try {
			await login(event({ email: 'a@b.test', password: 'secret-pw' }));
		} catch {
			// redirect — expected
		}
		expect(setLocaleArgs[1]).toBe('de');
	});

	test('rethrows non-APIError failures', async () => {
		signInImpl = async () => {
			throw new Error('db exploded');
		};

		await expect(login(event({ email: 'a@b.test', password: 'secret-pw' }))).rejects.toThrow(
			'db exploded'
		);
	});

	test('rejects an incomplete successful sign-in result', async () => {
		signInImpl = async () => ({ user: {} });

		await expect(login(event({ email: 'a@b.test', password: 'secret-pw' }))).rejects.toThrow(
			'Better Auth sign-in succeeded without a user id'
		);
	});
});
