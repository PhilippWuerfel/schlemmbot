import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { prismaVitePlugin } from '@prisma/orm-postgres/vite-plugin-contract-emit';
import { defineConfig } from 'vite';

// The Prisma plugin re-emits contract.json/contract.d.ts on contract edits during
// `vite dev` only; builds run `bun run contract:emit` first.
export default defineConfig({
	plugins: [prismaVitePlugin('prisma.config.ts'), tailwindcss(), sveltekit()]
});
