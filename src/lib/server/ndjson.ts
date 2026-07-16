/**
 * Wrap a streaming producer as a newline-delimited-JSON (NDJSON) Response. `produce`
 * receives a `send` that serializes one event per line; the stream closes when it
 * resolves or throws. Emitting an `{ type: "error", ... }` event is the producer's
 * job (so each endpoint localizes its own message) — this only guarantees the stream
 * is closed and applies the shared NDJSON headers. Used by the streaming AI endpoints
 * (recipe generation + chat) so the wire framing lives in one place.
 */
export function ndjsonResponse<Event>(
	produce: (send: (event: Event) => void) => Promise<void>
): Response {
	const encoder = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		async start(controller) {
			const send = (event: Event) =>
				controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
			try {
				await produce(send);
			} finally {
				controller.close();
			}
		}
	});

	return new Response(body, {
		headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' }
	});
}
