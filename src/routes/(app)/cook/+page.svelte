<script lang="ts">
	import { ChefHat } from '@lucide/svelte';
</script>

<div class="mx-auto flex max-w-xl flex-col items-center gap-4 py-12 text-center">
	<div class="flex size-16 items-center justify-center rounded-full bg-accent">
		<ChefHat class="size-8" aria-hidden="true" />
	</div>
	<h1 class="text-2xl font-semibold">Cook</h1>
	<p class="text-muted-foreground">
		Soon, schlemmbot will turn what's in your inventory into recipes — tailored to the season,
		your time budget, and what you feel like eating. Your AI cooking companion is on the way.
	</p>
	<p class="text-sm text-muted-foreground">
		For now, browse <a class="underline underline-offset-4" href="/recipes">Recipes</a> or stock
		your <a class="underline underline-offset-4" href="/inventory">Inventory</a>.
	</p>
</div>
