import * as Sentry from '@sentry/sveltekit';

Sentry.init({
	dsn: import.meta.env.PUBLIC_SENTRY_DSN || undefined,
	environment: import.meta.env.MODE,
	dataCollection: {
		cookies: false,
		genAI: { inputs: false, outputs: false },
		httpBodies: [],
		httpHeaders: { request: false, response: false },
		queryParams: false,
		stackFrameVariables: false,
		userInfo: false
	}
});

export const handleError = Sentry.handleErrorWithSentry();
