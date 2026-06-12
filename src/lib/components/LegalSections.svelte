<script lang="ts">
	import type { Section } from '$lib/content/legal/types';

	let { sections }: { sections: Section[] } = $props();
</script>

{#each sections as section}
	<section class="space-y-2">
		<h2 class="text-lg font-medium">{section.heading}</h2>
		{#each section.body as block}
			{#if typeof block === 'string'}
				<p class="text-muted-foreground leading-relaxed">{block}</p>
			{:else if Array.isArray(block)}
				<p class="text-muted-foreground leading-relaxed">{#each block as part}{#if typeof part === 'string'}{part}{:else if 'href' in part}<a href={part.href} target="_blank" rel="noopener" class="text-foreground underline hover:no-underline">{part.text}</a>{:else}<code class="rounded bg-muted px-1 py-0.5 text-sm">{part.code}</code>{/if}{/each}</p>
			{:else}
				<ul class="list-disc space-y-1 pl-5 text-muted-foreground leading-relaxed">
					{#each block.list as item}<li>{item}</li>{/each}
				</ul>
			{/if}
		{/each}
	</section>
{/each}
