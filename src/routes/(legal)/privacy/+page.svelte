<script lang="ts">
	import { privacy } from '$lib/content/legal/privacy';
</script>

<svelte:head><title>Datenschutzerklärung / Privacy Policy — SCHLEMMERai</title></svelte:head>

<h1 class="text-2xl font-semibold">Datenschutzerklärung / Privacy Policy</h1>

<div class="grid gap-8 md:grid-cols-2">
	<div lang="de" class="space-y-6">
		<span class="text-xs font-medium uppercase tracking-wider text-muted-foreground">Deutsch</span>
		{#each privacy.de.sections as section}
			<section class="space-y-2">
				<h2 class="text-lg font-medium">{section.heading}</h2>
				{#each section.body as paragraph}
					<p class="text-muted-foreground leading-relaxed">{paragraph}</p>
				{/each}
			</section>
		{/each}
		<p class="text-xs text-muted-foreground">{privacy.de.updated}</p>
	</div>

	<div lang="en" class="space-y-6">
		<span class="text-xs font-medium uppercase tracking-wider text-muted-foreground">English</span>
		{#each privacy.en.sections as section}
			<section class="space-y-2">
				<h2 class="text-lg font-medium">{section.heading}</h2>
				{#each section.body as paragraph}
					<p class="text-muted-foreground leading-relaxed">{paragraph}</p>
				{/each}
			</section>
		{/each}
		<p class="text-xs text-muted-foreground">{privacy.en.updated}</p>
	</div>
</div>
