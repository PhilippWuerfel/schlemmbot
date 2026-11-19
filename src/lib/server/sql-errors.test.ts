/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';
import { isExpectedUniqueViolation } from './sql-errors';

// Mirrors the documented shape of Prisma ORM 8's normalized driver error.
function sqlQueryError(
	message: string,
	fields: { sqlState: string; table: string; constraint: string }
): Error {
	return Object.assign(new Error(message), { kind: 'sql_query', ...fields });
}

describe('isExpectedUniqueViolation', () => {
	const expected = sqlQueryError('duplicate conversation', {
		sqlState: '23505',
		table: 'conversation',
		constraint: 'conversation_userId_recipeId_key'
	});

	test('accepts only the expected normalized unique violation', () => {
		expect(
			isExpectedUniqueViolation(
				expected,
				'conversation',
				'conversation_userId_recipeId_key'
			)
		).toBe(true);
	});

	test('rejects unrelated constraints, SQL states, and ordinary errors', () => {
		expect(isExpectedUniqueViolation(expected, 'conversation', 'other_constraint')).toBe(false);
		expect(
			isExpectedUniqueViolation(
				sqlQueryError('foreign key', {
					sqlState: '23503',
					table: 'conversation',
					constraint: 'conversation_userId_recipeId_key'
				}),
				'conversation',
				'conversation_userId_recipeId_key'
			)
		).toBe(false);
		expect(
			isExpectedUniqueViolation(
				new Error('connection failed'),
				'conversation',
				'conversation_userId_recipeId_key'
			)
		).toBe(false);
	});
});
