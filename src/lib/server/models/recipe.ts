import type { RecipeListItem } from '$lib/recipes/types';
import { db } from '../db';

export async function listRecipesForUser(userId: string): Promise<RecipeListItem[]> {
	return db.orm.Recipe.select('id', 'title', 'summary', 'servings', 'prepMinutes', 'category')
		.where((r) => r.userId.eq(userId))
		.orderBy((r) => r.title.asc())
		.all();
}