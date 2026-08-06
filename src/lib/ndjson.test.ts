/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { readNdjson } from './ndjson';

const eventSchema = z.discriminatedUnion('type', [
	z.object({ type: z.literal('partial'), value: z.string() }).strict(),
	z.object({ type: z.literal('done') }).strict(),
	z.object({ type: z.literal('error'), message: z.string() }).strict()
]);

function body(...chunks: string[]): ReadableStream<Uint8Array> {
	const encoder = new TextEncoder();
	return new ReadableStream({
		start(controller) {
			for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
			controller.close();
		}
	});
}

async function events(...chunks: string[]) {
	return Array.fromAsync(readNdjson(body(...chunks), eventSchema));
}

describe('readNdjson', () => {
	test('yields progressive events split across chunks and accepts a final line without newline', async () => {
		const stream = readNdjson(body('{"type":"par', 'tial","value":"one"}\n{"type":"done"}'), eventSchema);
		expect(await stream.next()).toEqual({
			done: false,
			value: { type: 'partial', value: 'one' }
		});
		expect(await stream.next()).toEqual({ done: false, value: { type: 'done' } });
		expect((await stream.next()).done).toBe(true);
	});

	test('reads multiple events from one chunk', async () => {
		expect(await events('{"type":"partial","value":"one"}\n{"type":"done"}\n')).toEqual([
			{ type: 'partial', value: 'one' },
			{ type: 'done' }
		]);
	});

	test('rejects malformed JSON and schema-invalid or unknown events', async () => {
		await expect(events('{bad}\n')).rejects.toThrow();
		await expect(events('{"type":"partial"}\n')).rejects.toThrow();
		await expect(events('{"type":"unknown"}\n')).rejects.toThrow();
	});

	test('rejects duplicate terminal and post-terminal events', async () => {
		await expect(events('{"type":"done"}\n{"type":"done"}\n')).rejects.toThrow(
			'after the stream terminated'
		);
		await expect(events('{"type":"error","message":"failed"}\n{"type":"partial","value":"late"}\n')).rejects.toThrow(
			'after the stream terminated'
		);
	});

	test('rejects EOF without a terminal event', async () => {
		await expect(events('{"type":"partial","value":"one"}\n')).rejects.toThrow(
			'without a terminal event'
		);
	});
});
