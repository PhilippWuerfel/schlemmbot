<script lang="ts">
	import { useI18n } from '$lib/i18n/context.svelte';
	import { about } from '$lib/content/legal/about';
	import { operator } from '$lib/content/legal/operator';
	import LegalSections from '$lib/components/LegalSections.svelte';

	const i18n = useI18n();
	const doc = $derived(about[i18n.locale]);
</script>

<svelte:head><title>{doc.title} — SCHLEMMERai</title></svelte:head>

<h1 class="text-2xl font-semibold">{doc.title}</h1>

<LegalSections sections={doc.sections} />

<p class="text-muted-foreground leading-relaxed">
	{doc.contactLine} <a href="mailto:{operator.email}" class="underline hover:no-underline">{operator.email}</a>
</p>
