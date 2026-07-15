/// <reference types="bun" />
// DB-integration test for the Prisma Next auth adapter — proves it persists/reads
// against a live DB, not just that it type-checks. Run: `bun test auth`.

import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

// Secret must be set before importing auth (read at module-eval); ≥32 chars.
process.env['BETTER_AUTH_SECRET'] ||= 'test-only-secret-not-for-production-0123456789';
process.env['BETTER_AUTH_URL'] ||= 'http://localhost:5173';

const hasDb = Boolean(process.env['DATABASE_URL']);

// Build a minimal instance from the adapter — not ./index, which imports
// `$app/server` (Vite-only) and can't resolve under bun test.
async function makeAuth() {
	const { betterAuth } = await import('better-auth');
	const { prismaNextAdapter } = await import('./adapter');
	return betterAuth({
		database: prismaNextAdapter,
		emailAndPassword: { enabled: true },
		secret: process.env['BETTER_AUTH_SECRET'],
		baseURL: process.env['BETTER_AUTH_URL']
	});
}

const auth = hasDb ? await makeAuth() : (null as never);
const { db } = hasDb ? await import('../../../prisma/db') : { db: null as never };

const EMAIL = 'adapter.test@example.com';
const PASSWORD = 'sup3r-secret-pw';

async function deleteTestUser() {
	const u = await db.orm.public.User.where((r: any) => r.email.eq(EMAIL)).first();
	if (u) await db.orm.public.User.where((r: any) => r.id.eq(u.id)).delete(); // cascade clears session/account
}

describe.skipIf(!hasDb)('Better Auth × Prisma Next adapter', () => {
	let signUpCookie = '';

	beforeAll(async () => {
		await deleteTestUser(); // idempotent: clear any leftover from a prior aborted run
		const res = await auth.api.signUpEmail({
			body: { email: EMAIL, password: PASSWORD, name: 'Adapter Test' },
			asResponse: true
		});
		expect(res.status).toBe(200);
		signUpCookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
	});

	// NB: don't close the shared `db` here — other DB test files in the same
	// `bun test` process reuse it. Bun tears down the process on completion.
	afterAll(async () => {
		await deleteTestUser();
	});

	test('sign-up persists a user row and a credential account', async () => {
		const user = await db.orm.public.User.where((r: any) => r.email.eq(EMAIL)).first();
		expect(user).not.toBeNull();
		if (!user) throw new Error('user not persisted'); // narrows for the rest
		expect(user.emailVerified).toBe(false);

		const accounts = await db.orm.public.Account.where((r: any) => r.userId.eq(user.id)).all();
		expect(accounts).toHaveLength(1);
		expect(accounts[0].providerId).toBe('credential');
		expect(accounts[0].password).toBeTruthy(); // hashed, never the plaintext
		expect(accounts[0].password).not.toBe(PASSWORD);
	});

	test('getSession resolves the user from the session cookie (server path)', async () => {
		const session = await auth.api.getSession({
			headers: new Headers({ cookie: signUpCookie })
		});
		expect(session?.user.email).toBe(EMAIL);
	});

	test('getSession returns null without a cookie (logged-out path)', async () => {
		const session = await auth.api.getSession({ headers: new Headers() });
		expect(session).toBeNull();
	});

	test('sign-in rejects a wrong password', async () => {
		const res = await auth.api.signInEmail({
			body: { email: EMAIL, password: 'definitely-wrong' },
			asResponse: true
		});
		expect(res.status).toBe(401);
	});

	test('sign-in accepts the correct password', async () => {
		const res = await auth.api.signInEmail({
			body: { email: EMAIL, password: PASSWORD },
			asResponse: true
		});
		expect(res.status).toBe(200);
	});
});
