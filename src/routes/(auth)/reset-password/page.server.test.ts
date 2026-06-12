/// <reference types="bun" />
// Control flow for the reset-password action: missing token and bad input fail
// before any auth call; an invalid/expired token maps to a localized fail(400);
// success forwards {newPassword, token} and redirects to /login?reset=1.
// `$lib/server/auth` is mocked (Vite-only import chain).

import { describe, test, expect, mock } from 'bun:test';
import { APIError } from 'better-auth/api';

let resetPasswordImpl: (args: any) => Promise<unknown> = async () => ({});

mock.module('$lib/server/auth', () => ({
	auth: { api: { resetPassword: (args: any) => resetPasswordImpl(args) } }
}));

const { actions } = await import('./+page.server.ts');
const resetPassword = (actions as any).default;

function event(fields: Record<string, string>) {
	const body = new URLSearchParams(fields);
	return {
		request: new Request('http://localhost/reset-password', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		locals: { user: null, locale: 'en' }
	} as any;
}

const FIELDS = {
	token: 'valid-token',
	newPassword: 'new-password-123',
	confirmPassword: 'new-password-123'
};

describe('reset-password action', () => {
	test('returns 400 when the token is missing without calling resetPassword', async () => {
		let called = false;
		resetPasswordImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await resetPassword(event({ ...FIELDS, token: '' }));
		expect(result.status).toBe(400);
		expect(called).toBe(false);
	});

	test('returns 400 on mismatched confirmation without calling resetPassword', async () => {
		let called = false;
		resetPasswordImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await resetPassword(event({ ...FIELDS, confirmPassword: 'different' }));
		expect(result.status).toBe(400);
		expect(called).toBe(false);
	});

	test('maps an invalid/expired token to a localized fail(400)', async () => {
		resetPasswordImpl = async () => {
			throw new APIError('BAD_REQUEST', { message: 'invalid token' });
		};

		const result: any = await resetPassword(event(FIELDS));
		expect(result.status).toBe(400);
		expect(result.data.error).toBe('This reset link is invalid or has expired.');
	});

	test('success: forwards {newPassword, token} and redirects to /login?reset=1', async () => {
		let receivedBody: unknown;
		resetPasswordImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		try {
			await resetPassword(event(FIELDS));
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303);
			expect(e.location).toBe('/login?reset=1');
		}
		expect(receivedBody).toEqual({ newPassword: 'new-password-123', token: 'valid-token' });
	});

	test('rethrows non-APIError failures', async () => {
		resetPasswordImpl = async () => {
			throw new Error('db exploded');
		};

		await expect(resetPassword(event(FIELDS))).rejects.toThrow('db exploded');
	});
});
