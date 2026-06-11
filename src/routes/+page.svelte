<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { BRAND } from '$lib/brand';
	import { useI18n } from '$lib/i18n/context.svelte';
	import Footer from '$lib/components/Footer.svelte';

	const { t } = useI18n();
</script>

<main class="flex min-h-svh flex-col items-center justify-center gap-8 px-6 text-center">
	<div class="flex flex-col gap-3">
		<h1 class="text-4xl font-semibold tracking-tight">{BRAND}</h1>
		<p class="text-muted-foreground max-w-sm text-balance">{t('landing_tagline')}</p>
	</div>
	<div class="flex w-full max-w-xs flex-col gap-3">
		<Button href="/login" class="h-11 w-full">{t('login_title')}</Button>
		<Button href="/register" variant="secondary" class="h-11 w-full">{t('register_title')}</Button>
	</div>
	<Footer />
</main>
