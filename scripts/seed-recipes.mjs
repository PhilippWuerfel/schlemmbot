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
let user = await db.orm.public.User.where((r) => r.email.eq(DEMO_ACCOUNT.email)).first();
if (user) {
	console.log(`Demo account ${DEMO_ACCOUNT.email} already exists`);
} else {
	await auth.api.signUpEmail({ body: DEMO_ACCOUNT });
	user = await db.orm.public.User.where((r) => r.email.eq(DEMO_ACCOUNT.email)).first();
	console.log(`Created demo account ${DEMO_ACCOUNT.email} (password: ${DEMO_ACCOUNT.password})`);
}

// Mark demo user as verified (ADR 0010): the seed fixture represents an already-onboarded
// user, not a fresh signup. Keeps the demo login banner-free.
if (!user.emailVerified) {
	await db.orm.public.User.where((r) => r.id.eq(user.id)).update({ emailVerified: true });
	user = await db.orm.public.User.where((r) => r.id.eq(user.id)).first();
	console.log(`Marked demo account as email-verified`);
}

const recipes = [
	{
		id: 'recipe-lentil-stew',
		title: 'Red lentil & vegetable stew',
		summary:
			'Hearty plant-forward stew with lentils, carrots, and spinach. High in fiber and fits the planetary plate.',
		servings: 4,
		prepMinutes: 45,
		category: 'Main',
		steps: [
			'Rinse the red lentils and chop the carrots and onion.',
			'Sauté onion in olive oil until translucent, ~5 min.',
			'Add carrots, lentils, tomatoes, and stock; simmer 25 min.',
			'Stir in spinach until wilted, season with cumin, salt, and pepper.'
		],
		ingredients: [
			{ name: 'red lentils', amount: 250, unit: 'g' },
			{ name: 'carrots', amount: 3, unit: 'Stück' },
			{ name: 'onion', amount: 1, unit: 'Stück' },
			{ name: 'chopped tomatoes', amount: 400, unit: 'g' },
			{ name: 'vegetable stock', amount: 750, unit: 'ml' },
			{ name: 'spinach', amount: 100, unit: 'g' },
			{ name: 'olive oil', amount: 2, unit: 'EL' }
		]
	},
	{
		id: 'recipe-oat-pancakes',
		title: 'Oat & banana pancakes',
		summary: 'Whole-grain breakfast with minimal added sugar and plenty of fruit.',
		servings: 2,
		prepMinutes: 20,
		category: 'Breakfast',
		steps: [
			'Blend oats, banana, milk, egg, and baking powder into a batter.',
			'Rest the batter 5 min while a non-stick pan heats.',
			'Cook small pancakes ~2 min per side until golden.',
			'Serve with fresh berries.'
		],
		ingredients: [
			{ name: 'rolled oats', amount: 120, unit: 'g' },
			{ name: 'banana', amount: 1, unit: 'Stück' },
			{ name: 'milk', amount: 150, unit: 'ml' },
			{ name: 'egg', amount: 1, unit: 'Stück' },
			{ name: 'baking powder', amount: 1, unit: 'TL' }
		]
	},
	{
		id: 'recipe-chickpea-bowl',
		title: 'Mediterranean chickpea bowl',
		summary: 'Chickpeas, cucumber, tomato, and herbs over brown rice with olive oil and lemon.',
		servings: 2,
		prepMinutes: 25,
		category: 'Main',
		steps: [
			'Cook the brown rice according to package directions.',
			'Dice cucumber and tomato; drain and rinse the chickpeas.',
			'Combine vegetables and chickpeas, dress with olive oil and lemon.',
			'Spoon over the rice and scatter with fresh herbs.'
		],
		ingredients: [
			{ name: 'chickpeas', amount: 400, unit: 'g' },
			{ name: 'brown rice', amount: 150, unit: 'g' },
			{ name: 'cucumber', amount: 1, unit: 'Stück' },
			{ name: 'tomato', amount: 2, unit: 'Stück' },
			{ name: 'olive oil', amount: 2, unit: 'EL' },
			{ name: 'lemon', amount: 1, unit: 'Stück' }
		]
	},
	{
		id: 'recipe-veg-curry',
		title: 'Coconut vegetable curry',
		summary: 'Mixed seasonal vegetables in a light coconut sauce; serve with millet or rice.',
		servings: 4,
		prepMinutes: 35,
		category: 'Main',
		steps: [
			'Chop the seasonal vegetables into bite-sized pieces.',
			'Fry curry paste briefly, then add the vegetables.',
			'Pour in coconut milk and simmer until tender, ~20 min.',
			'Serve over millet or rice.'
		],
		ingredients: [
			{ name: 'mixed seasonal vegetables', amount: 600, unit: 'g' },
			{ name: 'coconut milk', amount: 400, unit: 'ml' },
			{ name: 'curry paste', amount: 2, unit: 'EL' },
			{ name: 'millet', amount: 200, unit: 'g' }
		]
	},
	{
		id: 'recipe-berry-smoothie',
		title: 'Berry & greens smoothie',
		summary: 'Frozen berries, spinach, and oat milk for a quick nutrient-dense snack.',
		servings: 1,
		prepMinutes: 5,
		category: 'Snack',
		steps: ['Add all ingredients to a blender.', 'Blend until smooth and serve immediately.'],
		ingredients: [
			{ name: 'frozen mixed berries', amount: 150, unit: 'g' },
			{ name: 'spinach', amount: 30, unit: 'g' },
			{ name: 'oat milk', amount: 200, unit: 'ml' }
		]
	}
];

// Delete-then-create on our fixed ids: idempotent, and re-points any rows left
// behind by an earlier demo seed onto the real demo user. Deleting a recipe
// cascades to its RecipeIngredient rows (onDelete: Cascade).
for (const { ingredients, ...recipe } of recipes) {
	await db.orm.public.Recipe.where((r) => r.id.eq(recipe.id)).delete();
	await db.orm.public.Recipe.create({ ...recipe, userId: user.id, isFavorite: false });
	let position = 0;
	for (const ing of ingredients) {
		await db.orm.public.RecipeIngredient.create({
			id: `${recipe.id}-ing-${position}`,
			recipeId: recipe.id,
			name: ing.name,
			amount: ing.amount ?? null,
			unit: ing.unit ?? null,
			position
		});
		position += 1;
	}
}

console.log(`Seeded ${recipes.length} demo recipes (with ingredients + steps) for ${DEMO_ACCOUNT.email}`);

// A starter pantry so the Inventory tab has content on first login.
const inventory = [
	{ id: 'inv-tomatoes', name: 'tomatoes', quantity: 6, unit: 'Stück' },
	{ id: 'inv-olive-oil', name: 'olive oil', quantity: 500, unit: 'ml' },
	{ id: 'inv-red-lentils', name: 'red lentils', quantity: 500, unit: 'g' },
	{ id: 'inv-onions', name: 'onions', quantity: 4, unit: 'Stück' }
];
for (const item of inventory) {
	await db.orm.public.InventoryItem.where((i) => i.id.eq(item.id)).delete();
	await db.orm.public.InventoryItem.create({ ...item, userId: user.id });
}
console.log(`Seeded ${inventory.length} demo inventory items`);

// A default preferences row so the User tab shows real content on first login.
await db.orm.public.UserPreferences.where((p) => p.userId.eq(user.id)).delete();
await db.orm.public.UserPreferences.create({
	id: `prefs-${user.id}`,
	userId: user.id,
	dietary: 'vegetarian',
	excludedIngredients: ['peanuts'],
	householdSize: 2,
	timeBudget: 'normal'
});
console.log('Seeded default preferences');

await db.close();
