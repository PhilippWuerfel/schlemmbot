<script lang="ts">
	import { BRAND } from '$lib/brand';
	import Footer from '$lib/components/Footer.svelte';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="flex min-h-svh flex-col">
	<div class="flex flex-1 flex-col items-center">
		<div class="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
			<a href="/" class="text-lg font-semibold tracking-tight">{BRAND}</a>
			{@render children()}
		</div>
	</div>
	<Footer />
</div>
