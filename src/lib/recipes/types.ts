export type RecipeListItem = {
	id: string;
	title: string;
	summary: string | null;
	servings: number;
	prepMinutes: number | null;
	category: string | null;
};
