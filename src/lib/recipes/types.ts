export type RecipeListItem = {
	id: string;
	title: string;
	summary: string | null;
	servings: number;
	prepMinutes: number | null;
	category: string | null;
};

export type Ingredient = {
	id: string;
	name: string;
	amount: number | null;
	unit: string | null;
	position: number;
};

/** The full read-only detail view: list fields + eager-loaded ingredients + parsed steps. */
export type RecipeDetail = RecipeListItem & {
	ingredients: Ingredient[];
	steps: string[];
};
