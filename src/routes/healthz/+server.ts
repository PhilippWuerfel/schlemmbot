import { json } from '@sveltejs/kit';
import { rawDb } from '$lib/server/raw-db';
import type { RequestHandler } from './$types';

// Readiness check: the deploy health gate and container HEALTHCHECK hit this, so
// it must fail when the DB is unreachable/unmigrated rather than report healthy.
// Splittable into liveness (/healthz) + readiness (/readyz) later if needed.
export const GET: RequestHandler = async () => {
	try {
		await rawDb().query('SELECT 1');
		return json({ status: 'ok' });
	} catch {
		return json({ status: 'unhealthy' }, { status: 503 });
	}
};
