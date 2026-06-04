#!/usr/bin/env bun
/**
 * Seed the demo account and its planetary-health recipe catalog. Idempotent.
 * Creates a real Better Auth user (log in with DEMO_ACCOUNT creds) and seeds
 * recipes under its generated id — one command to a populated, loggable-in app.
 *   bun run db:seed
 */

import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { db } from '../src/prisma/db.ts';
import { prismaNextAdapter } from '../src/lib/server/auth/adapter.ts';

// Dev/agent demo account — log in with these after seeding. Dev-only.
const DEMO_ACCOUNT = {
	email: 'demo@schlemmbot.test',
	password: 'demopassword123',
	name: 'Demo Cook'
};

// Build auth from the adapter directly: src/lib/server/auth/index.ts imports
// `$app/server` (Vite-only), which can't resolve under plain bun.
const auth = betterAuth({
	database: prismaNextAdapter,
	emailAndPassword: { enabled: true },
	secret: process.env.BETTER_AUTH_SECRET,
	baseURL: process.env.BETTER_AUTH_URL
});

// Sign-up is the only path that writes a hashed credential account.
let user = await db.orm.User.where((r) => r.email.eq(DEMO_ACCOUNT.email)).first();
if (user) {
	console.log(`Demo account ${DEMO_ACCOUNT.email} already exists`);
} else {
	await auth.api.signUpEmail({ body: DEMO_ACCOUNT });
	user = await db.orm.User.where((r) => r.email.eq(DEMO_ACCOUNT.email)).first();
	console.log(`Created demo account ${DEMO_ACCOUNT.email} (password: ${DEMO_ACCOUNT.password})`);
}

const recipes = [
	{
		id: 'recipe-lentil-stew',
		title: 'Red lentil & vegetable stew',
		summary:
			'Hearty plant-forward stew with lentils, carrots, and spinach. High in fiber and fits the planetary plate.',
		servings: 4,
		prepMinutes: 45,
		category: 'Main'
	},
	{
		id: 'recipe-oat-pancakes',
		title: 'Oat & banana pancakes',
		summary: 'Whole-grain breakfast with minimal added sugar and plenty of fruit.',
		servings: 2,
		prepMinutes: 20,
		category: 'Breakfast'
	},
	{
		id: 'recipe-chickpea-bowl',
		title: 'Mediterranean chickpea bowl',
		summary: 'Chickpeas, cucumber, tomato, and herbs over brown rice with olive oil and lemon.',
		servings: 2,
		prepMinutes: 25,
		category: 'Main'
	},
	{
		id: 'recipe-veg-curry',
		title: 'Coconut vegetable curry',
		summary: 'Mixed seasonal vegetables in a light coconut sauce; serve with millet or rice.',
		servings: 4,
		prepMinutes: 35,
		category: 'Main'
	},
	{
		id: 'recipe-berry-smoothie',
		title: 'Berry & greens smoothie',
		summary: 'Frozen berries, spinach, and oat milk for a quick nutrient-dense snack.',
		servings: 1,
		prepMinutes: 5,
		category: 'Snack'
	}
];

// Delete-then-create on our fixed ids: idempotent, and re-points any rows left
// behind by an earlier demo seed onto the real demo user.
for (const recipe of recipes) {
	await db.orm.Recipe.where((r) => r.id.eq(recipe.id)).delete();
	await db.orm.Recipe.create({ ...recipe, userId: user.id });
}

console.log(`Seeded ${recipes.length} demo recipes for ${DEMO_ACCOUNT.email}`);
await db.close();
