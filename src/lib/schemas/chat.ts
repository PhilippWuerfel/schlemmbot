import { z } from 'zod';

/**
 * Chat input. The client posts only the new user message — the server owns the
 * transcript (loaded from the DB and windowed), so history can't be spoofed and
 * input cost stays bounded. The length cap is one of the chat cost controls.
 */
export const CHAT_MESSAGE_MAX = 2000;

export const chatRole = z.enum(['user', 'assistant']);

export const chatSendInput = z.object({
	message: z.string().trim().min(1).max(CHAT_MESSAGE_MAX)
});

export type ChatRole = z.infer<typeof chatRole>;
export type ChatSendInput = z.infer<typeof chatSendInput>;
