import * as Sentry from '@sentry/sveltekit';

Sentry.init({
	dsn: process.env.PUBLIC_SENTRY_DSN,
	environment: process.env.SENTRY_ENVIRONMENT ?? process.env.APP_ENV,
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
