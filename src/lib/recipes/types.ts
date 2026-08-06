export type RecipeSummary = {
	id: string;
	title: string;
	summary: string | null;
	servings: number;
	prepMinutes: number | null;
	category: string | null;
};

export type RecipeListItem = RecipeSummary & {
	isFavorite: boolean;
};

export type RecipeIngredientContent = {
	name: string;
	amount: number | null;
	unit: string | null;
	position: number;
};

export type RecipeCore = RecipeSummary & {
	steps: string[];
};

export type SharedRecipe = RecipeCore & {
	ingredients: RecipeIngredientContent[];
};

/** The owner-only detail adds ingredient identifiers required by the edit form. */
export type RecipeDetail = RecipeCore & {
	isFavorite: boolean;
	ingredients: Array<RecipeIngredientContent & { id: string }>;
};

/** One persisted chat turn, as sent to the client (id for keying, role, content). */
export type ChatMessageDto = {
	id: string;
	role: 'user' | 'assistant';
	content: string;
};

/**
 * The confirm action on the edit form. `run` receives the validated, possibly
 * user-tweaked input (e.g. "Save changes"). Kept here (not exported from the
 * component) so callers can construct it without importing the component.
 */
export type RecipeEditAction = {
	label: string;
	run: (input: import('$lib/schemas/recipe').RecipeEditInput) => Promise<void>;
};

/**
 * A still-streaming recipe draft: every field optional because the model fills
 * them in progressively. Client-safe (no server import) — the Cook page renders
 * these as fill-in cards until the final, validated recipes arrive.
 */
export type RecipeDraftPartial = {
	title?: string;
	summary?: string;
	servings?: number;
	prepMinutes?: number;
	ingredients?: Array<{ name?: string; amount?: number | null; unit?: string | null }>;
	steps?: string[];
};
