<script lang="ts">
	import { imprint } from '$lib/content/legal/imprint';
	import LegalSections from '$lib/components/LegalSections.svelte';
</script>

<svelte:head><title>Impressum / Imprint — SCHLEMMERai</title></svelte:head>

<h1 class="text-2xl font-semibold">Impressum / Imprint</h1>

<div class="grid gap-8 md:grid-cols-2">
	<div lang="de" class="space-y-6">
		<span class="text-xs font-medium uppercase tracking-wider text-muted-foreground">Deutsch</span>
		<LegalSections sections={imprint.de.sections} />
		<p class="border-t border-border pt-4 text-xs text-muted-foreground">{imprint.de.note}</p>
	</div>

	<div lang="en" class="space-y-6">
		<span class="text-xs font-medium uppercase tracking-wider text-muted-foreground">English</span>
		<LegalSections sections={imprint.en.sections} />
		<p class="border-t border-border pt-4 text-xs text-muted-foreground">{imprint.en.note}</p>
	</div>
</div>
