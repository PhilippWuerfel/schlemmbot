// Client-side reader for the newline-delimited-JSON (NDJSON) streams emitted by the
// AI endpoints. Shared by the streaming consumers (recipe generation + chat) so the
// framing parse and the not-OK error extraction live in one place. Client-safe — only
// web APIs (ReadableStream, TextDecoder), no server imports.

/** Yield one parsed JSON event per line as the response body streams in. */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<any> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let done = false;
	while (!done) {
		const chunk = await reader.read();
		done = chunk.done;
		buffer += decoder.decode(chunk.value, { stream: !done });
		let nl: number;
		while ((nl = buffer.indexOf('\n')) !== -1) {
			const line = buffer.slice(0, nl).trim();
			buffer = buffer.slice(nl + 1);
			if (line) yield JSON.parse(line);
		}
	}
}

/**
 * Pull a server-supplied `{ message }` out of a non-OK response body, or return null
 * when the body isn't that JSON shape — the caller supplies its own localized default.
 */
export async function errorMessage(res: Response): Promise<string | null> {
	try {
		const data = await res.json();
		return typeof data?.message === 'string' ? data.message : null;
	} catch {
		return null;
	}
}
