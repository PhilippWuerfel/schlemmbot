import * as Sentry from '@sentry/sveltekit';

export function reportUnexpectedError(error: unknown): void {
	Sentry.captureException(error);
}
