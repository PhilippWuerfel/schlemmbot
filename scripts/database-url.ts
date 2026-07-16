interface DatabaseTarget {
	databaseName: string;
	url: URL;
}

export function postgresDatabaseTarget(value: string | undefined): DatabaseTarget {
	if (!value?.trim()) throw new Error('DATABASE_URL is not set');

	let url: URL;
	try {
		url = new URL(value);
	} catch {
		throw new Error('DATABASE_URL must be a valid PostgreSQL URL');
	}
	if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
		throw new Error('DATABASE_URL must use the postgres or postgresql protocol');
	}
	const databaseName = decodeURIComponent(url.pathname.slice(1));
	if (!databaseName) throw new Error('DATABASE_URL must include a database name');

	return { databaseName, url };
}

export function resetDatabaseTarget(env: NodeJS.ProcessEnv) {
	const appEnv = env.APP_ENV;
	if (appEnv !== 'dev' && appEnv !== 'agent') {
		throw new Error(`Refusing to run: APP_ENV=${appEnv ?? '<missing>'} (must be dev or agent)`);
	}
	const { databaseName, url } = postgresDatabaseTarget(env.DATABASE_URL);
	const adminUrl = new URL(url);
	adminUrl.pathname = '/postgres';

	return { appEnv, databaseName, adminUrl: adminUrl.toString() };
}
