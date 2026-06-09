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

/** One persisted chat turn, as sent to the client (id for keying, role, content). */
export type ChatMessageDto = {
	id: string;
	role: 'user' | 'assistant';
	content: string;
};

/** Initial values the edit form seeds from — the current recipe, or a proposed edit. */
export type RecipeEditSeed = {
	title: string;
	summary: string | null;
	servings: number;
	prepMinutes: number | null;
	ingredients: Array<{ name: string; amount: number | null; unit: string | null }>;
	steps: string[];
};

/**
 * A confirm action on the edit form. `run` receives the validated, possibly
 * user-tweaked input — e.g. "Update this recipe" or "Save as a copy". Kept here (not
 * exported from the component) so both the form and the proposal review can import it.
 */
export type RecipeEditAction = {
	label: string;
	variant?: 'default' | 'outline';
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
