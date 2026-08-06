import { isUniqueConstraintViolation, SqlQueryError } from '@prisma-next/sql-errors';

export function isExpectedUniqueViolation(
	error: unknown,
	table: string,
	constraint: string
): boolean {
	return (
		isUniqueConstraintViolation(error) &&
		SqlQueryError.is(error) &&
		error.table === table &&
		error.constraint === constraint
	);
}
