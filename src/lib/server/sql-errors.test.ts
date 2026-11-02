/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';
import { SqlQueryError } from '@prisma/orm-family-sql/errors';
import { isExpectedUniqueViolation } from './sql-errors';

describe('isExpectedUniqueViolation', () => {
	const expected = new SqlQueryError('duplicate conversation', {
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
				new SqlQueryError('foreign key', {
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
