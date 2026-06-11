<script lang="ts">
	import { BRAND } from '$lib/brand';
	import { useI18n } from '$lib/i18n/context.svelte';
	import Footer from '$lib/components/Footer.svelte';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
	const { t } = useI18n();
</script>

<!-- Shared frame for login + register: centered column, wordmark + slogan above the card. -->
<div class="flex min-h-svh flex-col items-center justify-center gap-6 px-6 py-10">
	<div class="flex flex-col items-center gap-2 text-center">
		<a href="/" class="text-2xl font-semibold tracking-tight">{BRAND}</a>
		<p class="max-w-sm text-balance text-sm text-muted-foreground">{t('auth_slogan')}</p>
	</div>
	<div class="w-full max-w-sm">
		{@render children()}
	</div>
	<Footer />
</div>
