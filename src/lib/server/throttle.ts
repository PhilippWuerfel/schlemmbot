// In-memory cooldowns for self-throttled mail-sending paths: direct auth.api
// calls bypass Better Auth's HTTP rate limiter, so the server check must be
// ours. Single-node deploy; state resets on restart, which is acceptable.
const expiry = new Map<string, number>();

/**
 * Returns true and starts the cooldown if `key` is currently allowed; returns
 * false while a previous call's window is still open.
 */
export function checkCooldown(key: string, windowMs: number): boolean {
	const now = Date.now();
	const until = expiry.get(key);
	if (until !== undefined && now < until) return false;
	// Bound the map: attacker-supplied keys (e.g. arbitrary emails) must not
	// grow it forever.
	if (expiry.size > 10_000) {
		for (const [k, t] of expiry) if (t <= now) expiry.delete(k);
	}
	expiry.set(key, now + windowMs);
	return true;
}
