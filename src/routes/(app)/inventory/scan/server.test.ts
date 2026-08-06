/// <reference types="bun" />
// The fridge-photo scan endpoint, end to end through the server:
//   1. unauthenticated POSTs error(401) before any work (always runs).
//   2. a non-image upload is rejected with 415, an oversized one with 413,
//      a missing field with 400 — all before any AI/DB work (always runs).
//   3. the mock happy path returns { items, mock: true } (DB-gated: reads prefs).
//
// We stub `$app/server` (requireUser's getRequestEvent) and `$env/dynamic/private`
// (Vite virtual module) — empty env => no API key => the real offline mock runs, so
// no network. We do NOT stub the models.

import { describe, test, expect, mock } from 'bun:test';
import { MAX_IMAGE_BYTES } from '$lib/inventory/scan';

const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });
const capturedErrors: unknown[] = [];

mock.module('$app/server', () => ({
	getRequestEvent: () => ({ locals: (globalThis as any).__testLocals ?? { user: null } })
}));
mock.module('$env/dynamic/private', () => ({ env: {} }));
mock.module('$lib/server/monitoring', () => ({
	reportUnexpectedError: (error: unknown) => capturedErrors.push(error)
}));

const hasDb = Boolean(process.env['DATABASE_URL']);
const { POST } = await import('./+server.ts');

const locals = { locale: 'en' as const };

const fileRequest = (file: File) => {
	const fd = new FormData();
	fd.append('image', file);
	return new Request('http://localhost/test', { method: 'POST', body: fd });
};
const jpeg = (bytes = 16) => new File([new Uint8Array(bytes)], 'fridge.jpg', { type: 'image/jpeg' });

async function expectStatus(call: Promise<unknown>, status: number) {
	try {
		await call;
		throw new Error(`expected ${status}`);
	} catch (e: any) {
		expect(e.status).toBe(status);
	}
}

describe('scan endpoint — auth + input guards', () => {
	test('POST throws 401 when unauthenticated', async () => {
		capturedErrors.length = 0;
		setLocals(null);
		await expectStatus((POST as any)({ request: fileRequest(jpeg()), locals }), 401);
		expect(capturedErrors).toHaveLength(0);
	});

	test('a non-image upload is rejected with 415', async () => {
		capturedErrors.length = 0;
		setLocals({ id: 'scan-guard-user' });
		const txt = new File(['hello'], 'notes.txt', { type: 'text/plain' });
		await expectStatus((POST as any)({ request: fileRequest(txt), locals }), 415);
		expect(capturedErrors).toHaveLength(0);
	});

	test('an oversized image is rejected with 413', async () => {
		setLocals({ id: 'scan-guard-user' });
		await expectStatus(
			(POST as any)({ request: fileRequest(jpeg(MAX_IMAGE_BYTES + 1)), locals }),
			413
		);
	});

	test('a missing image field is rejected with 400', async () => {
		setLocals({ id: 'scan-guard-user' });
		const empty = new Request('http://localhost/test', { method: 'POST', body: new FormData() });
		await expectStatus((POST as any)({ request: empty, locals }), 400);
	});
});

describe.skipIf(!hasDb)('scan endpoint — mock happy path', () => {
	test('returns candidate items flagged mock with no API key', async () => {
		setLocals({ id: 'scan-mock-user' });
		const res: Response = await (POST as any)({ request: fileRequest(jpeg()), locals });
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.mock).toBe(true);
		expect(body.items.length).toBeGreaterThan(0);
		expect(body.items[0]).toHaveProperty('name');
		expect(body.items[0]).toHaveProperty('confidence');
	});
});
