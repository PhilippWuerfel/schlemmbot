/// <reference types="bun" />
// Auth + server-side throttle for the resend remote function. $app/server is
// Vite-only, so we stub it (command unwraps to the raw handler; getRequestEvent
// feeds controlled locals + a request). `$lib/server/auth` is mocked to a spy —
// the real module imports $app/server's Vite-only runtime and a live DB; the
// actual send is Better Auth's, not ours. Locals live on the shared
// __testLocals global (see preferences.remote.test.ts for why).

import { describe, test, expect, mock } from 'bun:test';

const setLocals = (user: unknown) => ((globalThis as any).__testLocals = { user });

mock.module('$app/server', () => ({
	query: (fn: any) => fn,
	// command(fn) and command(schema, fn) both unwrap to the handler.
	command: (fnOrSchema: any, maybeFn?: any) => maybeFn ?? fnOrSchema,
	getRequestEvent: () => ({
		locals: (globalThis as any).__testLocals ?? { user: null },
		request: new Request('http://localhost/'),
		cookies: { set: () => {} }
	})
}));

let sendVerificationEmailImpl: (args: any) => Promise<unknown> = async () => ({});

mock.module('$lib/server/auth', () => ({
	auth: { api: { sendVerificationEmail: (args: any) => sendVerificationEmailImpl(args) } }
}));

const { resendVerification } = await import('./verification.remote.ts');

describe('resendVerification — auth + throttle', () => {
	test('throws 401 when unauthenticated and never sends', async () => {
		let called = false;
		sendVerificationEmailImpl = async () => {
			called = true;
			return {};
		};

		setLocals(null);
		try {
			await (resendVerification as any)();
			throw new Error('expected 401');
		} catch (e: any) {
			expect(e.status).toBe(401);
		}
		expect(called).toBe(false);
	});

	test('authed: resends to the signed-in user’s own address', async () => {
		let receivedBody: unknown;
		sendVerificationEmailImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		setLocals({ id: 'verif-u1', email: 'verif-u1@test.local' });
		await (resendVerification as any)();
		expect(receivedBody).toEqual({ email: 'verif-u1@test.local' });
	});

	test('second resend inside the cooldown window throws 429 without sending', async () => {
		let calls = 0;
		sendVerificationEmailImpl = async () => {
			calls++;
			return {};
		};

		setLocals({ id: 'verif-u2', email: 'verif-u2@test.local' });
		await (resendVerification as any)();
		try {
			await (resendVerification as any)();
			throw new Error('expected 429');
		} catch (e: any) {
			expect(e.status).toBe(429);
		}
		expect(calls).toBe(1);
	});

	test('the cooldown is per user — another user may still send', async () => {
		let calls = 0;
		sendVerificationEmailImpl = async () => {
			calls++;
			return {};
		};

		setLocals({ id: 'verif-u3', email: 'verif-u3@test.local' });
		await (resendVerification as any)();
		setLocals({ id: 'verif-u4', email: 'verif-u4@test.local' });
		await (resendVerification as any)();
		expect(calls).toBe(2);
	});
});
