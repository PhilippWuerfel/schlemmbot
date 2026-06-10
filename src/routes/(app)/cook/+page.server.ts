import { listForUser } from '$lib/server/models/inventory';
import { getForUser } from '$lib/server/models/userPreferences';
import type { PageServerLoad } from './$types';

// The (app) guard already ensured locals.user. We only surface light hints here
// (empty inventory / no preferences); generation itself runs through the remote.
export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;
	const [items, prefs] = await Promise.all([listForUser(userId), getForUser(userId)]);
	return { inventoryCount: items.length, hasPreferences: prefs != null };
};
