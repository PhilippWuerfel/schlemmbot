// Client-side reader for the newline-delimited-JSON (NDJSON) streams emitted by the
// AI endpoints. Shared by the streaming consumers (recipe generation + chat) so the
// framing parse and the not-OK error extraction live in one place. Client-safe — only
// web APIs (ReadableStream, TextDecoder), no server imports.

import type { z } from 'zod';

export class UserVisibleError extends Error {}

/** Yield validated events immediately while requiring one terminal outcome. */
export async function* readNdjson<Event extends { type: string }>(
	body: ReadableStream<Uint8Array>,
	schema: z.ZodType<Event>
): AsyncGenerator<Event> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let terminal = false;

	function parse(line: string): Event {
		const event = schema.parse(JSON.parse(line));
		if (terminal) throw new Error('Received an event after the stream terminated');
		if (event.type === 'done' || event.type === 'error') terminal = true;
		return event;
	}

	while (true) {
		const chunk = await reader.read();
		if (chunk.done) break;
		buffer += decoder.decode(chunk.value, { stream: true });
		let nl: number;
		while ((nl = buffer.indexOf('\n')) !== -1) {
			const line = buffer.slice(0, nl).trim();
			buffer = buffer.slice(nl + 1);
			if (line) yield parse(line);
		}
	}

	buffer += decoder.decode();
	const finalLine = buffer.trim();
	if (finalLine) yield parse(finalLine);
	if (!terminal) throw new Error('Stream ended without a terminal event');
}
