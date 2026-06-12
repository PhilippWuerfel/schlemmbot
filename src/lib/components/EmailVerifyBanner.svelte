<script lang="ts">
	import { resendVerification } from '$lib/remote-functions/verification.remote';
	import { useI18n } from '$lib/i18n/context.svelte';

	const { t } = useI18n();

	let cooldown = $state(0);

	async function resend() {
		if (cooldown > 0) return;
		await resendVerification();
		cooldown = 60;
		const id = setInterval(() => {
			if (--cooldown <= 0) clearInterval(id);
		}, 1000);
	}
</script>

<div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-amber-50 px-4 py-2 text-sm text-amber-900">
	<span>{t('verify_banner_text')}</span>
	<button
		onclick={resend}
		disabled={cooldown > 0}
		class="min-h-11 underline underline-offset-2 disabled:opacity-50"
	>
		{cooldown > 0 ? t('verify_banner_sent') : t('verify_banner_resend')}
	</button>
	<span class="text-amber-700/70">{t('verify_banner_refresh')}</span>
</div>
