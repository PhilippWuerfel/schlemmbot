<script lang="ts">
	import { useI18n } from '$lib/i18n/context.svelte';
	import { about } from '$lib/content/legal/about';
	import { operator } from '$lib/content/legal/operator';

	const i18n = useI18n();
	const doc = $derived(about[i18n.locale]);
</script>

<svelte:head><title>{doc.title} — SCHLEMMERai</title></svelte:head>

<h1 class="text-2xl font-semibold">{doc.title}</h1>

{#each doc.sections as section}
	<section class="space-y-2">
		<h2 class="text-lg font-medium">{section.heading}</h2>
		{#each section.body as paragraph}
			<p class="text-muted-foreground leading-relaxed">{paragraph}</p>
		{/each}
	</section>
{/each}

<p class="text-muted-foreground leading-relaxed">
	{doc.contactLine} <a href="mailto:{operator.email}" class="underline hover:no-underline">{operator.email}</a>
</p>
