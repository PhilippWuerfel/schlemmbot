import { z } from 'zod';
import { cookingPreferencesInput } from './preferences';

/**
 * Input validator for a recipe-generation request, shared by the Cook UI and the
 * server-side remote command — one source of truth for a valid request.
 */
export const COOK_INTENTS = ['use_inventory', 'budget', 'explore'] as const;

export const generateInput = z.object({
	intent: z.enum(COOK_INTENTS).default('use_inventory'),
	prompt: z.string().trim().max(500).optional(),
	preferences: cookingPreferencesInput
});

export type CookIntent = (typeof COOK_INTENTS)[number];
export type CookInput = z.infer<typeof generateInput>;
