import type { LayoutServerLoad } from './$types';

// Expose the request locale (resolved in hooks.server.ts) to every page via
// `page.data.locale`, so the client i18n store can seed itself and hydration
// matches the server-rendered language. Django analogy: a context processor that
// puts the active language into every template's context.
export const load: LayoutServerLoad = ({ locals }) => {
	return { locale: locals.locale };
};
