/// <reference types="bun" />
// DB-integration test for the Prisma 8 auth adapter — proves it persists/reads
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
	const { prismaAdapter } = await import('./adapter');
	return betterAuth({
		database: prismaAdapter,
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

async function deleteTestVerifications() {
	await db.orm.public.Verification.where((r: any) =>
		r.identifier.eq('adapter-verification.test')
	).deleteAndCount();
}

describe.skipIf(!hasDb)('Better Auth × Prisma 8 adapter', () => {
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
		await deleteTestVerifications();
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

	test('verification dates, pagination, bulk operations, and atomic consumption round-trip', async () => {
		const { prismaAdapter } = await import('./adapter');
		const adapter = prismaAdapter({
			database: prismaAdapter,
			secret: process.env['BETTER_AUTH_SECRET'],
			baseURL: process.env['BETTER_AUTH_URL']
		});
		const identifier = 'adapter-verification.test';
		await deleteTestVerifications();

		for (let index = 0; index < 3; index++) {
			await adapter.create({
				model: 'verification',
				data: {
					identifier,
					value: `token-${index}`,
					expiresAt: new Date(`2030-01-01T00:0${index}:00.000Z`),
					createdAt: new Date(`2029-01-01T00:0${index}:00.000Z`),
					updatedAt: new Date(`2029-01-01T00:0${index}:00.000Z`)
				}
			});
		}

		const page = await adapter.findMany<{ value: string; expiresAt: Date }>({
			model: 'verification',
			where: [{ field: 'identifier', value: identifier }],
			sortBy: { field: 'createdAt', direction: 'asc' },
			offset: 1,
			limit: 1
		});
		expect(page).toHaveLength(1);
		expect(page[0].value).toBe('token-1');
		expect(page[0].expiresAt).toBeInstanceOf(Date);
		expect(await adapter.count({ model: 'verification', where: [{ field: 'identifier', value: identifier }] })).toBe(3);

		expect(
			await adapter.updateMany({
				model: 'verification',
				where: [{ field: 'identifier', value: identifier }],
				update: { value: 'updated', expiresAt: new Date('2031-01-01T00:00:00.000Z') }
			})
		).toBe(3);
		const consumed = await adapter.consumeOne<{ expiresAt: Date }>({
			model: 'verification',
			where: [
				{ field: 'identifier', value: identifier },
				{ field: 'value', value: 'updated' }
			]
		});
		expect(consumed?.expiresAt).toBeInstanceOf(Date);
		expect(
			await adapter.deleteMany({
				model: 'verification',
				where: [{ field: 'identifier', value: identifier }]
			})
		).toBe(2);
	});
});
