import { z } from 'zod';

/**
 * Input validator for the change-password form action — one schema as the
 * source of truth for the field rules. Messages are i18n keys (like login/
 * register), so the client localizes them with `t()` and the server with
 * `translate()`. The 8-char minimum mirrors the `minlength` on the form input;
 * the confirm field guards against a typo silently changing the password.
 */
export const changePasswordInput = z
	.object({
		currentPassword: z.string().min(1, 'auth_password_required'),
		newPassword: z.string().min(8, 'auth_password_too_short'),
		confirmPassword: z.string()
	})
	.refine((d) => d.newPassword === d.confirmPassword, {
		message: 'auth_passwords_no_match',
		path: ['confirmPassword']
	});

export type ChangePasswordInput = z.infer<typeof changePasswordInput>;

/**
 * Input validator for the delete-account form action. Only the password is
 * needed — Better Auth's `deleteUser` re-verifies it against the credential
 * account before erasing the user (and, via the FK cascade, all their data).
 */
export const deleteAccountInput = z.object({
	password: z.string().min(1, 'Password is required.')
});

export type DeleteAccountInput = z.infer<typeof deleteAccountInput>;

/**
 * Login/register validators. Unlike the schemas above, their messages are i18n
 * *keys*, not English prose: the client maps them with `t()` for inline feedback
 * and the server with `translate()`. One schema is the single source of truth for
 * the rules, localized in both places.
 */
export const loginInput = z.object({
	email: z.email('auth_email_invalid'),
	password: z.string().min(1, 'auth_password_required')
});

export type LoginInput = z.infer<typeof loginInput>;

export const registerInput = z
	.object({
		name: z.string().min(1, 'auth_name_required'),
		email: z.email('auth_email_invalid'),
		password: z.string().min(8, 'auth_password_too_short'),
		confirmPassword: z.string()
	})
	.refine((d) => d.password === d.confirmPassword, {
		message: 'auth_passwords_no_match',
		path: ['confirmPassword']
	});

export type RegisterInput = z.infer<typeof registerInput>;

export const changeEmailInput = z.object({
	newEmail: z.email('auth_email_invalid')
});

export type ChangeEmailInput = z.infer<typeof changeEmailInput>;

export const forgotPasswordInput = z.object({
	email: z.email('auth_email_invalid')
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordInput>;

/** Same password rules as changePasswordInput, minus the current-password field. */
export const resetPasswordInput = z
	.object({
		newPassword: z.string().min(8, 'auth_password_too_short'),
		confirmPassword: z.string()
	})
	.refine((d) => d.newPassword === d.confirmPassword, {
		message: 'auth_passwords_no_match',
		path: ['confirmPassword']
	});

export type ResetPasswordInput = z.infer<typeof resetPasswordInput>;
