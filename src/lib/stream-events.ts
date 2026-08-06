import { z } from 'zod';

const recipePartial = z
	.object({
		title: z.string().optional(),
		summary: z.string().optional(),
		servings: z.number().optional(),
		prepMinutes: z.number().optional(),
		ingredients: z
			.array(
				z
					.object({
						name: z.string().optional(),
						amount: z.number().nullable().optional(),
						unit: z.string().nullable().optional()
					})
					.strict()
			)
			.optional(),
		steps: z.array(z.string()).optional()
	})
	.strict();

const recipeListItem = z
	.object({
		id: z.string(),
		title: z.string(),
		summary: z.string().nullable(),
		servings: z.number(),
		prepMinutes: z.number().nullable(),
		category: z.string().nullable(),
		isFavorite: z.boolean()
	})
	.strict();

export const generationPartialEvent = z
	.object({ type: z.literal('partial'), recipes: z.array(recipePartial) })
	.strict();

export const generationStreamEvent = z.discriminatedUnion('type', [
	generationPartialEvent,
	z.object({ type: z.literal('done'), recipes: z.array(recipeListItem), mock: z.boolean() }).strict(),
	z.object({ type: z.literal('error'), message: z.string().min(1) }).strict()
]);

export const chatStreamEvent = z.discriminatedUnion('type', [
	z.object({ type: z.literal('text'), delta: z.string().min(1) }).strict(),
	z.object({ type: z.literal('done') }).strict(),
	z.object({ type: z.literal('error'), message: z.string().min(1) }).strict()
]);

export type GenerationStreamEvent = z.infer<typeof generationStreamEvent>;
export type ChatStreamEvent = z.infer<typeof chatStreamEvent>;
