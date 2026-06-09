/// <reference types="bun" />
// Auth + reconciliation for the preferences remote functions. $app/server is
// Vite-only, so we stub it (query/command unwrap to the raw handler; getRequestEvent
// feeds controlled locals + a cookie spy). The model is stubbed so no DB is touched —
// we assert the handler's contract: 401 when unauthenticated, and on success it
// persists the language AND writes the locale cookie (the cookie ⇄ DB reconciliation).

import { describe, test, expect, mock, beforeEach } from 'bun:test';

// requireUser binds getRequestEvent from whichever test file loads it first, so the
// active locals must live on a shared global (a per-file closure wouldn't reach the
// cached requireUser). Every $app/server stub follows this same shape.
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

const setLanguageForUser = mock(async (_userId: string, _locale: string) => {});
mock.module('$lib/server/models/userPreferences', () => ({
	upsertForUser: mock(async () => ({})),
	setLanguageForUser,
	getForUser: mock(async () => null)
}));

const { savePreferences, setLanguage } = await import('./preferences.remote.ts');

beforeEach(() => {
	cookieSet.mockClear();
	setLanguageForUser.mockClear();
});

describe('preferences remote functions — auth enforcement', () => {
	test('savePreferences throws 401 when unauthenticated', async () => {
		setLocals(null);
		try {
			await (savePreferences as any)({ allergies: [] });
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
	});

	test('setLanguage throws 401 when unauthenticated — no persist, no cookie', async () => {
		setLocals(null);
		try {
			await (setLanguage as any)('de');
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
		expect(setLanguageForUser).not.toHaveBeenCalled();
		expect(cookieSet).not.toHaveBeenCalled();
	});
});

describe('setLanguage — persists and reconciles the cookie', () => {
	test('authed: writes the DB record and sets the locale cookie', async () => {
		setLocals({ id: 'user-1' });
		await (setLanguage as any)('de');

		expect(setLanguageForUser).toHaveBeenCalledWith('user-1', 'de');

		expect(cookieSet).toHaveBeenCalledTimes(1);
		const [name, value, opts] = cookieSet.mock.calls[0];
		expect(name).toBe('locale');
		expect(value).toBe('de');
		expect(opts).toMatchObject({ path: '/', sameSite: 'lax' });
	});
});
