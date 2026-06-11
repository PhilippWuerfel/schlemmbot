<script lang="ts">
	import type { Section } from '$lib/content/legal/types';

	let { sections }: { sections: Section[] } = $props();
</script>

{#each sections as section}
	<section class="space-y-2">
		<h2 class="text-lg font-medium">{section.heading}</h2>
		{#each section.body as paragraph}
			<p class="text-muted-foreground leading-relaxed">{#if typeof paragraph === 'string'}{paragraph}{:else}{#each paragraph as part}{#if typeof part === 'string'}{part}{:else if 'href' in part}<a href={part.href} target="_blank" rel="noopener" class="text-foreground underline hover:no-underline">{part.text}</a>{:else}<code class="rounded bg-muted px-1 py-0.5 text-sm">{part.code}</code>{/if}{/each}{/if}</p>
		{/each}
	</section>
{/each}
