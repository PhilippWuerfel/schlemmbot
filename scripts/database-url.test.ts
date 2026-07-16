/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';
import { postgresDatabaseTarget, resetDatabaseTarget } from './database-url';

describe('database command preflight', () => {
	test('requires an explicit safe reset profile', () => {
		const url = 'postgresql://user:pass@localhost:5432/app';
		expect(() => resetDatabaseTarget({ DATABASE_URL: url })).toThrow('APP_ENV=<missing>');
		expect(() => resetDatabaseTarget({ APP_ENV: 'production', DATABASE_URL: url })).toThrow(
			'APP_ENV=production'
		);
	});

	test('rejects malformed, non-PostgreSQL, and empty database URLs', () => {
		expect(() => postgresDatabaseTarget('not a url')).toThrow('valid PostgreSQL URL');
		expect(() => postgresDatabaseTarget('https://localhost/app')).toThrow('postgres or postgresql');
		expect(() => postgresDatabaseTarget('postgresql://localhost/')).toThrow('database name');
	});

	test('builds an administrative URL only after accepting an agent target', () => {
		expect(
			resetDatabaseTarget({
				APP_ENV: 'agent',
				DATABASE_URL: 'postgresql://user:pass@localhost:5432/worktree?sslmode=disable'
			})
		).toEqual({
			appEnv: 'agent',
			databaseName: 'worktree',
			adminUrl: 'postgresql://user:pass@localhost:5432/postgres?sslmode=disable'
		});
	});
});
