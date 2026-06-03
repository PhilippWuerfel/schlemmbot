#!/usr/bin/env bun
/**
 * Seed demo recipes for the planetary health diet catalog.
 * Idempotent: skips insert when recipes already exist for the demo user.
 */

import 'dotenv/config';
import { db } from '../src/prisma/db.ts';

const DEMO_USER_ID = 'demo-user';

const recipes = [
	{
		id: 'recipe-lentil-stew',
		title: 'Red lentil & vegetable stew',
		summary:
			'Hearty plant-forward stew with lentils, carrots, and spinach. High in fiber and fits the planetary plate.',
		servings: 4,
		prepMinutes: 45,
		category: 'Main',
		userId: DEMO_USER_ID,
	},
	{
		id: 'recipe-oat-pancakes',
		title: 'Oat & banana pancakes',
		summary: 'Whole-grain breakfast with minimal added sugar and plenty of fruit.',
		servings: 2,
		prepMinutes: 20,
		category: 'Breakfast',
		userId: DEMO_USER_ID,
	},
	{
		id: 'recipe-chickpea-bowl',
		title: 'Mediterranean chickpea bowl',
		summary:
			'Chickpeas, cucumber, tomato, and herbs over brown rice with olive oil and lemon.',
		servings: 2,
		prepMinutes: 25,
		category: 'Main',
		userId: DEMO_USER_ID,
	},
	{
		id: 'recipe-veg-curry',
		title: 'Coconut vegetable curry',
		summary: 'Mixed seasonal vegetables in a light coconut sauce; serve with millet or rice.',
		servings: 4,
		prepMinutes: 35,
		category: 'Main',
		userId: DEMO_USER_ID,
	},
	{
		id: 'recipe-berry-smoothie',
		title: 'Berry & greens smoothie',
		summary: 'Frozen berries, spinach, and oat milk for a quick nutrient-dense snack.',
		servings: 1,
		prepMinutes: 5,
		category: 'Snack',
		userId: DEMO_USER_ID,
	},
];

const existing = await db.orm.Recipe.select('id')
	.where((r) => r.userId.eq(DEMO_USER_ID))
	.take(1)
	.all();

if (existing.length > 0) {
	console.log(`Skipping seed: recipe(s) already exist for ${DEMO_USER_ID}`);
	await db.close();
	process.exit(0);
}

for (const recipe of recipes) {
	await db.orm.Recipe.create(recipe);
}

console.log(`Seeded ${recipes.length} demo recipes for ${DEMO_USER_ID}`);
await db.close();
