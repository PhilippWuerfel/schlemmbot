<script lang="ts">
	import { useI18n } from '$lib/i18n/context.svelte';

	const { t } = useI18n();
</script>

<footer class="border-t border-border">
	<nav class="mx-auto flex max-w-3xl items-center justify-center gap-2 px-6 py-2">
		<a href="/about" class="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground hover:text-foreground">{t('footer_about')}</a>
		<a href="/imprint" class="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground hover:text-foreground">{t('footer_imprint')}</a>
		<a href="/privacy" class="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground hover:text-foreground">{t('footer_privacy')}</a>
	</nav>
</footer>
