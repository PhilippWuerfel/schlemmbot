import tailwindcss from '@tailwindcss/vite';
import { prismaVitePlugin } from '@prisma/orm-toolchain/vite-plugin-contract-emit';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [prismaVitePlugin('prisma.config.ts'), tailwindcss(), sveltekit()] });
