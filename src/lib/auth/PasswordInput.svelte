<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Eye, EyeOff } from '@lucide/svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	// A password field with a show/hide toggle. Shared by login + register (two
	// fields), so it lives in $lib per ui-composition.md. `value` is bindable and
	// every other native attribute (id, name, required, minlength, onblur…) flows
	// through to the underlying Input via rest props.
	let {
		value = $bindable(''),
		...rest
	}: { value?: string } & Omit<HTMLInputAttributes, 'type' | 'files'> = $props();

	const { t } = useI18n();
	let revealed = $state(false);
</script>

<div class="relative">
	<Input bind:value type={revealed ? 'text' : 'password'} class="pr-11" {...rest} />
	<button
		type="button"
		onclick={() => (revealed = !revealed)}
		aria-label={revealed ? t('auth_hide_password') : t('auth_show_password')}
		class="absolute top-1/2 right-0 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
	>
		{#if revealed}
			<EyeOff class="size-4" aria-hidden="true" />
		{:else}
			<Eye class="size-4" aria-hidden="true" />
		{/if}
	</button>
</div>
