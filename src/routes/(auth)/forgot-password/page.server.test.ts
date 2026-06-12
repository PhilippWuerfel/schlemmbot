/// <reference types="bun" />
// Control flow for the forgot-password action: bad input fails before any auth
// call; the response is identical whether the account exists or the request
// fails (anti-enumeration); repeated requests for the same IP or address hit
// the in-memory throttle. `$lib/server/auth` is mocked (Vite-only import chain);
// the throttle is real, so each test uses distinct IPs/emails.

import { describe, test, expect, mock } from 'bun:test';

let requestPasswordResetImpl: (args: any) => Promise<unknown> = async () => ({});

mock.module('$lib/server/auth', () => ({
	auth: { api: { requestPasswordReset: (args: any) => requestPasswordResetImpl(args) } }
}));

const { actions } = await import('./+page.server.ts');
const forgotPassword = (actions as any).default;

function event(email: string, ip: string) {
	const body = new URLSearchParams({ email });
	return {
		request: new Request('http://localhost/forgot-password', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		locals: { user: null, locale: 'en' },
		getClientAddress: () => ip
	} as any;
}

describe('forgot-password action', () => {
	test('returns 400 on an invalid address without calling requestPasswordReset', async () => {
		let called = false;
		requestPasswordResetImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await forgotPassword(event('not-an-email', '10.0.0.1'));
		expect(result.status).toBe(400);
		expect(called).toBe(false);
	});

	test('success: forwards email + redirectTo and reports the generic message', async () => {
		let receivedBody: unknown;
		requestPasswordResetImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		const result: any = await forgotPassword(event('Known@Test.Local', '10.0.0.2'));
		expect(result).toEqual({ sent: true });
		expect(receivedBody).toEqual({ email: 'known@test.local', redirectTo: '/reset-password' });
	});

	test('a failing request still reports the generic success (anti-enumeration)', async () => {
		requestPasswordResetImpl = async () => {
			throw new Error('smtp down');
		};

		const result: any = await forgotPassword(event('fails@test.local', '10.0.0.3'));
		expect(result).toEqual({ sent: true });
	});

	test('second request for the same address inside the window returns 429 without sending', async () => {
		let calls = 0;
		requestPasswordResetImpl = async () => {
			calls++;
			return {};
		};

		await forgotPassword(event('throttled@test.local', '10.0.0.4'));
		const result: any = await forgotPassword(event('throttled@test.local', '10.0.0.5'));
		expect(result.status).toBe(429);
		expect(calls).toBe(1);
	});

	test('second request from the same IP inside the window returns 429 without sending', async () => {
		let calls = 0;
		requestPasswordResetImpl = async () => {
			calls++;
			return {};
		};

		await forgotPassword(event('ip-a@test.local', '10.0.0.6'));
		const result: any = await forgotPassword(event('ip-b@test.local', '10.0.0.6'));
		expect(result.status).toBe(429);
		expect(calls).toBe(1);
	});
});
