<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Eye, EyeOff } from '@lucide/svelte';
	import { useI18n } from '$lib/i18n/context.svelte';

	// A password field with a show/hide toggle. Shared by login + register (two
	// fields), so it lives in $lib per ui-composition.md. Forwards the attributes
	// the forms need; the rest stay on the native input.
	let {
		id,
		name,
		required = false,
		minlength
	}: { id: string; name: string; required?: boolean; minlength?: number } = $props();

	const { t } = useI18n();
	let revealed = $state(false);
</script>

<div class="relative">
	<Input
		{id}
		{name}
		{required}
		{minlength}
		type={revealed ? 'text' : 'password'}
		class="pr-10"
	/>
	<button
		type="button"
		onclick={() => (revealed = !revealed)}
		aria-label={revealed ? t('auth_hide_password') : t('auth_show_password')}
		class="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
	>
		{#if revealed}
			<EyeOff class="size-4" aria-hidden="true" />
		{:else}
			<Eye class="size-4" aria-hidden="true" />
		{/if}
	</button>
</div>
