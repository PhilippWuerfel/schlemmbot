// Prisma ORM 8 normalizes driver failures into a `SqlQueryError` (kind `sql_query`)
// carrying the SQLSTATE plus constraint metadata. The class lives in an internal
// family package that application code must not import, so match its documented
// shape structurally instead.
const UNIQUE_VIOLATION_SQLSTATE = '23505';

type SqlQueryErrorShape = Error & {
	kind: 'sql_query';
	sqlState?: string;
	table?: string;
	constraint?: string;
};

function isSqlQueryError(error: unknown): error is SqlQueryErrorShape {
	return error instanceof Error && 'kind' in error && error.kind === 'sql_query';
}

export function isExpectedUniqueViolation(
	error: unknown,
	table: string,
	constraint: string
): boolean {
	return (
		isSqlQueryError(error) &&
		error.sqlState === UNIQUE_VIOLATION_SQLSTATE &&
		error.table === table &&
		error.constraint === constraint
	);
}
