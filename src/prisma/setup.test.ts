import { describe, expect, test } from 'bun:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { db } from './db';

const require = createRequire(import.meta.url);
const cliRequire = createRequire(require.resolve('prisma/package.json'));
const runtimeRequire = createRequire(require.resolve('@prisma/orm-postgres/package.json'));
const versionOf = (path: string): string => JSON.parse(readFileSync(path, 'utf8')).version;

describe('Prisma 8 setup', () => {
	test('CLI and runtime resolve the same ORM toolchain version', () => {
		const runtimeVersion = versionOf(require.resolve('@prisma/orm-postgres/package.json'));
		expect(versionOf(cliRequire.resolve('@prisma/orm-toolchain/package.json'))).toBe(runtimeVersion);
		expect(versionOf(runtimeRequire.resolve('@prisma/orm-toolchain/package.json'))).toBe(runtimeVersion);
		expect(versionOf(require.resolve('@prisma/orm-family-sql/package.json'))).toBe(runtimeVersion);
	});

	test('the synced skill matches the installed runtime', () => {
		const skill = readFileSync(new URL('../../.agents/skills/prisma-8/SKILL.md', import.meta.url), 'utf8');
		expect(skill).toContain(`library_version: '${versionOf(require.resolve('@prisma/orm-postgres/package.json'))}'`);
	});

	test('ORM queries keep explicit storage names and owner predicates', () => {
		const plan = db.orm.public.Recipe.where({ userId: 'setup-owner' }).select('id').prepared.all().plan;
		const query = db.toSql(plan);
		expect(query.sql).toContain('"public"."recipe"');
		expect(query.sql).toContain('"userId"');
		expect(query.params).toContain('setup-owner');
	});
});
