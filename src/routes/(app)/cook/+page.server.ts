import { listForUser } from '$lib/server/models/inventory';
import { getForUser } from '$lib/server/models/userPreferences';
import type { PageServerLoad } from './$types';

// The (app) guard already ensured locals.user. Preferences initialize temporary
// cooking state in the page; generation still validates its own request snapshot.
export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;
	const [items, prefs] = await Promise.all([listForUser(userId), getForUser(userId)]);
	return { inventoryCount: items.length, preferences: prefs };
};
