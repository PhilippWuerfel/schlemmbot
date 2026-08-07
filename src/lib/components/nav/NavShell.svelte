<script lang="ts">
	import { page } from '$app/state';
	import { navItems } from './nav-items';
	import { BRAND } from '$lib/brand';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	const { t } = useI18n();

	const isActive = (href: string) =>
		page.url.pathname === href || page.url.pathname.startsWith(href + '/');
</script>

<div class="flex min-h-svh flex-col md:flex-row">
	<!-- Sidebar: md and up -->
	<aside class="hidden border-r md:flex md:w-56 md:flex-col md:gap-1 md:p-3">
		<span class="px-3 py-2 text-lg font-semibold">{BRAND}</span>
		<nav class="flex flex-col gap-1">
			{#each navItems as item (item.href)}
				{@const active = isActive(item.href)}
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {active
						? 'bg-accent text-accent-foreground'
						: 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'}"
				>
					<item.icon class="size-5 shrink-0" aria-hidden="true" />
					<span class="min-w-0 truncate">{t(item.labelKey)}</span>
				</a>
			{/each}
		</nav>
	</aside>

	<!-- Page content -->
	<main class="min-w-0 flex-1 px-4 pt-4 pb-20 md:px-8 md:py-8 md:pb-8">
		<div class="mx-auto w-full max-w-7xl">
			{@render children()}
		</div>
	</main>

	<!-- Bottom tab bar: mobile only -->
	<nav
		class="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
	>
		{#each navItems as item (item.href)}
			{@const active = isActive(item.href)}
			<a
				href={item.href}
				aria-current={active ? 'page' : undefined}
				class="flex h-14 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {active
					? 'text-foreground'
					: 'text-muted-foreground'}"
			>
				<item.icon class="size-5 shrink-0" aria-hidden="true" />
				<span>{t(item.labelKey)}</span>
			</a>
		{/each}
	</nav>
</div>
