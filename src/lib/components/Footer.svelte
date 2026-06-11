<script lang="ts">
	import { useI18n } from '$lib/i18n/context.svelte';

	const { t } = useI18n();
</script>

<footer class="border-t border-border">
	<nav class="mx-auto flex max-w-3xl items-center justify-center gap-6 px-6 py-4">
		<a href="/about" class="text-sm text-muted-foreground hover:text-foreground">{t('footer_about')}</a>
		<a href="/imprint" class="text-sm text-muted-foreground hover:text-foreground">{t('footer_imprint')}</a>
		<a href="/privacy" class="text-sm text-muted-foreground hover:text-foreground">{t('footer_privacy')}</a>
	</nav>
</footer>
