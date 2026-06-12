<script lang="ts">
	import NavShell from '$lib/components/nav/NavShell.svelte';
	import EmailVerifyBanner from '$lib/components/EmailVerifyBanner.svelte';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
</script>

{#if !data.emailVerified}
	<EmailVerifyBanner />
{/if}
<NavShell {children} />
