const DEFAULT_NEXT = '/recipes';

/** Accept only absolute app paths; never let auth forms become an open redirect. */
export function safeNextPath(value: string | null): string {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
		return DEFAULT_NEXT;
	}
	try {
		decodeURI(value);
		const url = new URL(value, 'http://schlemmbot.internal');
		return url.origin === 'http://schlemmbot.internal' ? `${url.pathname}${url.search}${url.hash}` : DEFAULT_NEXT;
	} catch {
		return DEFAULT_NEXT;
	}
}
