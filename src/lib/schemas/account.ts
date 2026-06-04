import { z } from 'zod';

/**
 * Input validator for the change-password form action — one schema as the
 * source of truth for the field rules, matching the inventory/preferences
 * pattern. The 8-char minimum mirrors the `minlength` on the form input.
 */
export const changePasswordInput = z.object({
	currentPassword: z.string().min(1, 'Current password is required.'),
	newPassword: z.string().min(8, 'New password must be at least 8 characters.')
});

export type ChangePasswordInput = z.infer<typeof changePasswordInput>;
