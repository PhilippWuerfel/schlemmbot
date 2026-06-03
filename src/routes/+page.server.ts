import {DEMO_USER_ID} from '$lib/demo-user';
import {listRecipesForUser} from '$lib/server/models/recipe';
import type {PageServerLoad} from './$types';

export const load: PageServerLoad = async () => {
    const recipes = await listRecipesForUser(DEMO_USER_ID);
    return {recipes};
}