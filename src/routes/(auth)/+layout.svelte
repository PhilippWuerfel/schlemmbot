<script lang="ts">
	import { BRAND } from '$lib/brand';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<!-- Shared frame for login + register: centered column, wordmark above the card. -->
<div class="flex min-h-svh flex-col items-center justify-center gap-6 px-6 py-10">
	<a href="/" class="text-2xl font-semibold tracking-tight">{BRAND}</a>
	<div class="w-full max-w-sm">
		{@render children()}
	</div>
</div>
