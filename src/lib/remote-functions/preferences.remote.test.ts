/// <reference types="bun" />
// Auth + reconciliation for the preferences remote functions. $app/server is
// Vite-only, so we stub it (query/command unwrap to the raw handler; getRequestEvent
// feeds controlled locals + a cookie spy). We do NOT mock the model — bun's
// mock.module is process-global and would leak into userPreferences.test.ts. Instead
// the persist path runs against the real DB (gated on DATABASE_URL), matching the
// repo convention: remote tests prove auth always; the DB round-trip is integration.

import { describe, test, expect, mock, beforeEach } from 'bun:test';

// requireUser binds getRequestEvent from whichever test file loads it first, so the
// active locals must live on a shared global (a per-file closure wouldn't reach the
// cached requireUser). The cookie spy is read back to assert the SSR cookie write.
const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });
const cookieSet = mock((_name: string, _value: string, _opts: unknown) => {});

mock.module('$app/server', () => ({
	query: (fn: any) => fn,
	command: (_schema: any, fn: any) => fn,
	getRequestEvent: () => ({
		locals: (globalThis as any).__testLocals ?? { user: null },
		cookies: { set: cookieSet }
	})
}));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { db } = hasDb ? await import('../../prisma/db') : { db: null as never };
const prefs = hasDb ? await import('../server/models/userPreferences') : (null as never);
const { savePreferences, setLanguage } = await import('./preferences.remote.ts');

beforeEach(() => cookieSet.mockClear());

describe('preferences remote functions — auth enforcement (always runs)', () => {
	test('savePreferences throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (savePreferences as any)({ excludedIngredients: [] });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test('setLanguage throws 401 when unauthenticated — no cookie written', async () => {
		setLocals(null);
		try {
			await (setLanguage as any)('de');
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
		expect(cookieSet).not.toHaveBeenCalled();
	});
});

describe.skipIf(!hasDb)('setLanguage — persists and reconciles the cookie', () => {
	const userId = 'test-set-language-remote';

	async function ensureUser(id: string) {
		const existing = await db.orm.public.User.where((u: any) => u.id.eq(id)).first();
		if (existing) return;
		const now = new Date().toISOString();
		await db.orm.public.User.create({
			id,
			name: id,
			email: `${id}@test.local`,
			emailVerified: false,
			createdAt: now,
			updatedAt: now
		});
	}

	test('authed: writes the DB record and sets the locale cookie', async () => {
		await ensureUser(userId);
		setLocals({ id: userId });

		await (setLanguage as any)('de');

		// DB durable record updated.
		expect((await prefs.getForUser(userId))?.language).toBe('de');

		// SSR cookie set with the right name/value/attributes.
		expect(cookieSet).toHaveBeenCalledTimes(1);
		const [name, value, opts] = cookieSet.mock.calls[0];
		expect(name).toBe('locale');
		expect(value).toBe('de');
		expect(opts).toMatchObject({ path: '/', sameSite: 'lax' });

		await db.orm.public.User.where((u: any) => u.id.eq(userId)).delete();
	});
});
