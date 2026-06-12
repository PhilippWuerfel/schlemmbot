/// <reference types="bun" />
// Unit tests for the `deleteAccount` and `changeEmail` form actions' control
// flow: unauthenticated and bad-input requests fail before any auth call; a
// rejected request maps to fail(400); success returns/redirects as designed.
// The real deletion + cascade is proven separately in
// src/lib/server/auth/delete-user.test.ts.
//
// `$lib/server/auth` is mocked so we drive each API call's outcome and avoid
// its `$app/server` import (Vite-only); `$lib/server/email` is mocked so the
// change-email security alert is observable. mock.module leaks across a
// `bun test` run, but only `+page.server` files import these modules under
// test, so the stubs are contained.

import { describe, test, expect, mock, beforeEach } from 'bun:test';
import { APIError } from 'better-auth/api';

let deleteUserImpl: (args: any) => Promise<unknown> = async () => ({});
let changeEmailImpl: (args: any) => Promise<unknown> = async () => ({});
let changePasswordImpl: (args: any) => Promise<unknown> = async () => ({});

mock.module('$lib/server/auth', () => ({
	auth: {
		api: {
			deleteUser: (args: any) => deleteUserImpl(args),
			changeEmail: (args: any) => changeEmailImpl(args),
			changePassword: (args: any) => changePasswordImpl(args)
		}
	}
}));

let mailSendImpl: (msg: any) => Promise<void> = async () => {};
const mailSend = mock((msg: any) => mailSendImpl(msg));

mock.module('$lib/server/email', () => ({
	mailer: { send: (msg: any) => mailSend(msg) }
}));

const { actions } = await import('./+page.server.ts');
const deleteAccount = (actions as any).deleteAccount;
const changeEmail = (actions as any).changeEmail;
const changePassword = (actions as any).changePassword;

function event(password: string | null, user: unknown) {
	const body = new URLSearchParams();
	if (password !== null) body.set('password', password);
	return {
		request: new Request('http://localhost/user?/deleteAccount', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		locals: { user, locale: 'en' }
	} as any;
}

const USER = { id: 'u1', email: 'u1@test.local' };

describe('deleteAccount action', () => {
	test('returns 401 when unauthenticated and never calls deleteUser', async () => {
		let called = false;
		deleteUserImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await deleteAccount(event('any', null));
		expect(result.status).toBe(401);
		expect(result.data.deleteError).toBe('Not signed in.');
		expect(called).toBe(false);
	});

	test('returns 400 on empty password without calling deleteUser', async () => {
		let called = false;
		deleteUserImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await deleteAccount(event('', USER));
		expect(result.status).toBe(400);
		expect(result.data.deleteError).toBe('Password is required.');
		expect(called).toBe(false);
	});

	test('maps a rejected password to fail(400) with the API message', async () => {
		deleteUserImpl = async () => {
			throw new APIError('BAD_REQUEST', { message: 'Invalid password' });
		};

		const result: any = await deleteAccount(event('wrong-pw', USER));
		expect(result.status).toBe(400);
		expect(result.data.deleteError).toBe('Invalid password');
	});

	test('redirects to /login?deleted=1 on success', async () => {
		let receivedBody: unknown;
		deleteUserImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		try {
			await deleteAccount(event('correct-pw', USER));
			throw new Error('expected a redirect to be thrown');
		} catch (e: any) {
			expect(e.status).toBe(303);
			expect(e.location).toBe('/login?deleted=1');
		}
		// The typed password is forwarded to Better Auth for verification.
		expect(receivedBody).toEqual({ password: 'correct-pw' });
	});

	test('rethrows non-APIError failures', async () => {
		deleteUserImpl = async () => {
			throw new Error('db exploded');
		};

		await expect(deleteAccount(event('correct-pw', USER))).rejects.toThrow('db exploded');
	});
});

function changePasswordEvent(fields: Record<string, string>, user: unknown) {
	const body = new URLSearchParams(fields);
	return {
		request: new Request('http://localhost/user?/changePassword', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		locals: { user, locale: 'en' }
	} as any;
}

describe('changePassword action', () => {
	const FIELDS = {
		currentPassword: 'old-password',
		newPassword: 'new-password-123',
		confirmPassword: 'new-password-123'
	};

	test('returns 401 when unauthenticated and never calls changePassword', async () => {
		let called = false;
		changePasswordImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await changePassword(changePasswordEvent(FIELDS, null));
		expect(result.status).toBe(401);
		expect(called).toBe(false);
	});

	test('returns 400 on mismatched confirmation without calling changePassword', async () => {
		let called = false;
		changePasswordImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await changePassword(
			changePasswordEvent({ ...FIELDS, confirmPassword: 'different' }, USER)
		);
		expect(result.status).toBe(400);
		expect(called).toBe(false);
	});

	test('maps a rejected current password to fail(400)', async () => {
		changePasswordImpl = async () => {
			throw new APIError('BAD_REQUEST', { message: 'Invalid password' });
		};

		const result: any = await changePassword(changePasswordEvent(FIELDS, USER));
		expect(result.status).toBe(400);
		expect(result.data.passwordError).toBe('Invalid password');
	});

	test('success: revokes other sessions so a hijacked session is evicted', async () => {
		let receivedBody: unknown;
		changePasswordImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		const result: any = await changePassword(changePasswordEvent(FIELDS, USER));
		expect(result).toEqual({ passwordSuccess: true });
		expect(receivedBody).toEqual({
			currentPassword: 'old-password',
			newPassword: 'new-password-123',
			revokeOtherSessions: true
		});
	});
});

function changeEmailEvent(newEmail: string | null, user: unknown) {
	const body = new URLSearchParams();
	if (newEmail !== null) body.set('newEmail', newEmail);
	return {
		request: new Request('http://localhost/user?/changeEmail', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body
		}),
		locals: { user, locale: 'en' }
	} as any;
}

const EMAIL_USER = { id: 'u1', name: 'U One', email: 'old@test.local' };

describe('changeEmail action', () => {
	beforeEach(() => {
		mailSend.mockClear();
		mailSendImpl = async () => {};
	});

	test('returns 401 when unauthenticated and never calls changeEmail', async () => {
		let called = false;
		changeEmailImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await changeEmail(changeEmailEvent('new@test.local', null));
		expect(result.status).toBe(401);
		expect(result.data.emailError).toBe('Not signed in.');
		expect(called).toBe(false);
		expect(mailSend).not.toHaveBeenCalled();
	});

	test('returns 400 on an invalid address without calling changeEmail', async () => {
		let called = false;
		changeEmailImpl = async () => {
			called = true;
			return {};
		};

		const result: any = await changeEmail(changeEmailEvent('not-an-email', EMAIL_USER));
		expect(result.status).toBe(400);
		expect(result.data.emailError).toBe('Enter a valid email address.');
		expect(called).toBe(false);
		expect(mailSend).not.toHaveBeenCalled();
	});

	test('maps a rejected change to fail(400) without alerting the old address', async () => {
		changeEmailImpl = async () => {
			throw new APIError('BAD_REQUEST', { message: 'Change rejected' });
		};

		const result: any = await changeEmail(changeEmailEvent('new@test.local', EMAIL_USER));
		expect(result.status).toBe(400);
		expect(result.data.emailError).toBe('Change rejected');
		expect(mailSend).not.toHaveBeenCalled();
	});

	test('success: forwards to Better Auth and alerts the OLD address', async () => {
		let receivedBody: unknown;
		changeEmailImpl = async ({ body }: any) => {
			receivedBody = body;
			return {};
		};

		const result: any = await changeEmail(changeEmailEvent('new@test.local', EMAIL_USER));
		expect(result).toEqual({ emailChangeRequested: true });
		expect(receivedBody).toEqual({ newEmail: 'new@test.local', callbackURL: '/user' });

		// Detective control: the security alert goes to the pre-change address
		// and names the requested new one.
		expect(mailSend).toHaveBeenCalledTimes(1);
		const msg = mailSend.mock.calls[0][0];
		expect(msg.to).toBe('old@test.local');
		expect(msg.text).toContain('new@test.local');
	});

	test('a failing alert mail never fails the request', async () => {
		changeEmailImpl = async () => ({});
		mailSendImpl = async () => {
			throw new Error('smtp down');
		};

		const result: any = await changeEmail(changeEmailEvent('new@test.local', EMAIL_USER));
		expect(result).toEqual({ emailChangeRequested: true });
	});

	test('rethrows non-APIError failures', async () => {
		changeEmailImpl = async () => {
			throw new Error('db exploded');
		};

		await expect(changeEmail(changeEmailEvent('new@test.local', EMAIL_USER))).rejects.toThrow(
			'db exploded'
		);
	});
});
