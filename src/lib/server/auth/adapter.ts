// Custom Better Auth adapter over Prisma 8 (ADR 0004): Better Auth's built-in
// adapter targets the legacy Prisma Client API, so we translate requests into `db.orm`.
// Contract field names are transcribed 1:1 from Better Auth's schema — no remapping.

import { createAdapterFactory } from 'better-auth/adapters';
import type { CleanedWhere, CustomAdapter } from 'better-auth/adapters';
import { and, or, not } from '@prisma/orm-postgres/orm-client';
import { db } from '../../../prisma/db';

const DATE_FIELDS: Record<string, ReadonlySet<string>> = {
	user: new Set(['createdAt', 'updatedAt']),
	session: new Set(['expiresAt', 'createdAt', 'updatedAt']),
	account: new Set(['accessTokenExpiresAt', 'refreshTokenExpiresAt', 'createdAt', 'updatedAt']),
	verification: new Set(['expiresAt', 'createdAt', 'updatedAt'])
};

function toStorageValue(model: string, field: string, value: unknown): unknown {
	if (!DATE_FIELDS[model.toLowerCase()]?.has(field)) return value;
	if (Array.isArray(value)) return value.map((item) => toStorageValue(model, field, item));
	return value instanceof Date ? value.toISOString() : value;
}

function toStorageData<T>(model: string, data: T): T {
	return Object.fromEntries(
		Object.entries(data as Record<string, any>).map(([field, value]) => [
			field,
			toStorageValue(model, field, value)
		])
	) as T;
}

function toAdapterData<T>(model: string, row: T): T {
	const dateFields = DATE_FIELDS[model.toLowerCase()];
	if (!dateFields) return row;
	return Object.fromEntries(
		Object.entries(row as Record<string, any>).map(([field, value]) => [
			field,
			dateFields.has(field) && typeof value === 'string' ? new Date(value) : value
		])
	) as T;
}

// `any`: dynamic dispatch across heterogeneous collections; Better Auth's surface
// is `Record<string, any>` anyway. Model names arrive lowercase singular.
function collection(model: string): any {
	switch (model.toLowerCase()) {
		case 'user':
			return db.orm.public.User;
		case 'session':
			return db.orm.public.Session;
		case 'account':
			return db.orm.public.Account;
		case 'verification':
			return db.orm.public.Verification;
		default:
			throw new Error(`[auth adapter] unknown model "${model}"`);
	}
}

function predicate(model: string, r: any, w: CleanedWhere): any {
	const f = r[w.field];
	const v = toStorageValue(model, w.field, w.value);
	const insensitive = w.mode === 'insensitive';
	switch (w.operator) {
		case 'eq':
			if (v === null) return f.isNull();
			// `eq` is case-sensitive; emulate insensitive equality via ilike (emails, no wildcards)
			return insensitive ? f.ilike(String(v)) : f.eq(v);
		case 'ne':
			return v === null ? f.isNotNull() : f.neq(v);
		case 'lt':
			return f.lt(v);
		case 'lte':
			return f.lte(v);
		case 'gt':
			return f.gt(v);
		case 'gte':
			return f.gte(v);
		case 'in':
			return f.in(v as unknown[]);
		case 'not_in':
			return not(f.in(v as unknown[]));
		case 'contains':
			return insensitive ? f.ilike(`%${v}%`) : f.like(`%${v}%`);
		case 'starts_with':
			return insensitive ? f.ilike(`${v}%`) : f.like(`${v}%`);
		case 'ends_with':
			return insensitive ? f.ilike(`%${v}`) : f.like(`%${v}`);
		default:
			throw new Error(`[auth adapter] unsupported operator "${w.operator}"`);
	}
}

// AND-group and OR-group composed, then AND'd together.
function applyWhere(model: string, coll: any, where?: CleanedWhere[]): any {
	if (!where || where.length === 0) return coll;
	return coll.where((r: any) => {
		const ands = where
			.filter((w) => (w.connector ?? 'AND') === 'AND')
			.map((w) => predicate(model, r, w));
		const ors = where
			.filter((w) => w.connector === 'OR')
			.map((w) => predicate(model, r, w));
		const parts: any[] = [];
		if (ands.length) parts.push(ands.length === 1 ? ands[0] : and(...ands));
		if (ors.length) parts.push(ors.length === 1 ? ors[0] : or(...ors));
		return parts.length === 1 ? parts[0] : and(...parts);
	});
}

export const prismaAdapter = createAdapterFactory({
	config: {
		adapterId: 'prisma-8',
		adapterName: 'Prisma 8 Adapter',
		usePlural: false,
		supportsNumericIds: false,
		supportsDates: true,
		supportsBooleans: true,
		supportsJSON: false
		// transaction omitted; native consumeOne keeps single-use credentials atomic
	},
	adapter: (): CustomAdapter => ({
		async create({ model, data, select }) {
			const coll = collection(model);
			const q = select && select.length ? coll.select(...select) : coll;
			return toAdapterData(model, await q.create(toStorageData(model, data)));
		},

		async findOne({ model, where, select }) {
			let q = applyWhere(model, collection(model), where);
			if (select && select.length) q = q.select(...select);
			const row = await q.first();
			return row ? toAdapterData(model, row) : null;
		},

		async findMany({ model, where, limit, select, sortBy, offset }) {
			let q = applyWhere(model, collection(model), where);
			if (select && select.length) q = q.select(...select);
			if (sortBy) q = q.orderBy((r: any) => r[sortBy.field][sortBy.direction]());
			if (typeof offset === 'number') q = q.offset(offset);
			if (typeof limit === 'number') q = q.limit(limit);
			return (await q.all()).map((row: Record<string, any>) => toAdapterData(model, row));
		},

		async update({ model, where, update }) {
			const row = await applyWhere(model, collection(model), where).update(
				toStorageData(model, update)
			);
			return row ? toAdapterData(model, row) : null;
		},

		async updateMany({ model, where, update }) {
			// updateAndCount updates every matching row and returns how many — unlike
			// update(), which touches only the first match.
			return applyWhere(model, collection(model), where).updateAndCount(
				toStorageData(model, update)
			);
		},

		async delete({ model, where }) {
			await applyWhere(model, collection(model), where).delete();
		},

		async deleteMany({ model, where }) {
			return applyWhere(model, collection(model), where).deleteAndCount();
		},

		async consumeOne({ model, where }) {
			const row = await applyWhere(model, collection(model), where).delete();
			return row ? toAdapterData(model, row) : null;
		},

		async count({ model, where }) {
			// Top-level count() is reserved for include() refinements; aggregate is
			// the collection-level counterpart.
			const { n } = await applyWhere(model, collection(model), where).aggregate((agg: any) => ({
				n: agg.count()
			}));
			return n;
		}
	})
});
