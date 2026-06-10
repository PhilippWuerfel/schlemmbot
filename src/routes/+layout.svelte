<script lang="ts">
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';
	import { setI18n } from '$lib/i18n/context.svelte';

	let { children, data } = $props();

	// The server-resolved `data.locale` (from the cookie) is authoritative. The toggle
	// sets a transient client-side `override` for an instant switch before its
	// persistence round-trip; the `$effect` clears that override whenever a navigation
	// hands us a fresh `data.locale`, so the cookie/DB source always reclaims control
	// (e.g. after login reconciliation, or a different user signing in).
	let override = $state<typeof data.locale | null>(null);
	const locale = $derived(override ?? data.locale);
	$effect(() => {
		data.locale;
		override = null;
	});

	setI18n(
		() => locale,
		(next) => (override = next)
	);
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>
{@render children()}
