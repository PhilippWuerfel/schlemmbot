// Custom Better Auth adapter over Prisma Next (ADR 0004): Better Auth's built-in
// adapters don't speak Prisma Next, so we translate its requests into `db.orm`.
// Contract field names are transcribed 1:1 from Better Auth's schema — no remapping.

import { createAdapterFactory } from 'better-auth/adapters';
import type { CleanedWhere, CustomAdapter } from 'better-auth/adapters';
import { and, or, not } from '@prisma-next/sql-orm-client';
import { db } from '../../../prisma/db';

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

function predicate(r: any, w: CleanedWhere): any {
	const f = r[w.field];
	const v = w.value;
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
function applyWhere(coll: any, where?: CleanedWhere[]): any {
	if (!where || where.length === 0) return coll;
	return coll.where((r: any) => {
		const ands = where.filter((w) => (w.connector ?? 'AND') === 'AND').map((w) => predicate(r, w));
		const ors = where.filter((w) => w.connector === 'OR').map((w) => predicate(r, w));
		const parts: any[] = [];
		if (ands.length) parts.push(ands.length === 1 ? ands[0] : and(...ands));
		if (ors.length) parts.push(ors.length === 1 ? ors[0] : or(...ors));
		return parts.length === 1 ? parts[0] : and(...parts);
	});
}

export const prismaNextAdapter = createAdapterFactory({
	config: {
		adapterId: 'prisma-next',
		adapterName: 'Prisma Next Adapter',
		usePlural: false,
		supportsNumericIds: false,
		supportsDates: true,
		supportsBooleans: true,
		supportsJSON: false
		// transaction omitted → multi-op work (e.g. consumeOne fallback) runs sequentially
	},
	adapter: (): CustomAdapter => ({
		async create({ model, data, select }) {
			const coll = collection(model);
			const q = select && select.length ? coll.select(...select) : coll;
			return q.create(data);
		},

		async findOne({ model, where, select }) {
			let q = applyWhere(collection(model), where);
			if (select && select.length) q = q.select(...select);
			return (await q.first()) ?? null;
		},

		async findMany({ model, where, limit, select, sortBy, offset }) {
			let q = applyWhere(collection(model), where);
			if (select && select.length) q = q.select(...select);
			if (sortBy) q = q.orderBy((r: any) => r[sortBy.field][sortBy.direction]());
			if (typeof offset === 'number') q = q.skip(offset);
			if (typeof limit === 'number') q = q.take(limit);
			return q.all();
		},

		async update({ model, where, update }) {
			const row = await applyWhere(collection(model), where).update(update);
			return row ?? null;
		},

		async updateMany({ model, where, update }) {
			// updateCount updates every matching row and returns how many — unlike
			// update(), which touches only the first match.
			return applyWhere(collection(model), where).updateCount(update);
		},

		async delete({ model, where }) {
			await applyWhere(collection(model), where).delete();
		},

		async deleteMany({ model, where }) {
			// deleteAll removes every matching row (delete() removes only the first)
			// and resolves to the deleted rows, whose length is the count.
			const deleted = await applyWhere(collection(model), where).deleteAll();
			return deleted.length;
		},

		async count({ model, where }) {
			// Top-level count() is reserved for include() refinements; aggregate is
			// the collection-level counterpart.
			const { n } = await applyWhere(collection(model), where).aggregate((agg: any) => ({
				n: agg.count()
			}));
			return n;
		}
	})
});
