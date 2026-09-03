import { isUniqueConstraintViolation, SqlQueryError } from '@prisma/orm-family-sql/errors';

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
