<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Textarea } from '$lib/components/ui/textarea';
	import { Badge } from '$lib/components/ui/badge';
	import * as Card from '$lib/components/ui/card';
	import RecipeCard from '$lib/components/recipes/RecipeCard.svelte';
	import StreamingRecipeCard from '$lib/components/recipes/StreamingRecipeCard.svelte';
	import { Loader2, Sparkles } from '@lucide/svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import { readNdjson, UserVisibleError } from '$lib/ndjson';
	import type { MessageKey } from '$lib/i18n/messages';
	import type { CookIntent } from '$lib/schemas/cook';
	import type { RecipeDraftPartial, RecipeListItem } from '$lib/recipes/types';
	import { generationStreamEvent } from '$lib/stream-events';
	import { generateInput } from '$lib/schemas/cook';
	import type { Dietary, TimeBudget } from '$lib/preferences/types';
	import CookPreferences from './CookPreferences.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { t } = useI18n();

	const INTENTS: { value: CookIntent; labelKey: MessageKey }[] = [
		{ value: 'use_inventory', labelKey: 'cook_intent_use_inventory' },
		{ value: 'budget', labelKey: 'cook_intent_budget' },
		{ value: 'explore', labelKey: 'cook_intent_explore' }
	];

	let intent = $state<CookIntent>('use_inventory');
	let prompt = $state('');
	// svelte-ignore state_referenced_locally
	let dietary = $state<Dietary | ''>(data.preferences?.dietary ?? '');
	// svelte-ignore state_referenced_locally
	let timeBudget = $state<TimeBudget | ''>(data.preferences?.timeBudget ?? '');
	// svelte-ignore state_referenced_locally
	let householdSize = $state<number | null>(data.preferences?.householdSize ?? null);
	// svelte-ignore state_referenced_locally
	let excludedIngredients = $state<string[]>(data.preferences?.excludedIngredients ?? []);
	let loading = $state(false);
	let results = $state<RecipeListItem[]>([]);
	let streaming = $state<RecipeDraftPartial[]>([]);
	let isMock = $state(false);
	let errorMsg = $state<string | null>(null);
	let invalidField = $state<string | null>(null);

	function currentInput() {
		return {
			intent,
			prompt: prompt.trim() || undefined,
			preferences: {
				dietary: dietary === '' ? null : dietary,
				timeBudget: timeBudget === '' ? null : timeBudget,
				householdSize: householdSize == null ? null : Number(householdSize),
				excludedIngredients
			}
		};
	}

	function validatePreferences() {
		const parsed = generateInput.safeParse(currentInput());
		if (parsed.success) {
			invalidField = null;
			return parsed.data;
		}
		invalidField = String(parsed.error.issues[0]?.path[1] ?? '');
		return null;
	}

	// Stream from the generate endpoint: read newline-delimited JSON events, render
	// partial drafts as they fill in, then swap to the persisted recipes on "done".
	async function generate() {
		const input = validatePreferences();
		if (!input) return;
		loading = true;
		errorMsg = null;
		streaming = [];
		try {
			const res = await fetch('/cook/generate', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(input)
			});
			if (!res.ok || !res.body) {
				throw new UserVisibleError(t('cook_error'));
			}

			for await (const event of readNdjson(res.body, generationStreamEvent)) {
				if (event.type === 'partial') {
					streaming = event.recipes;
				} else if (event.type === 'done') {
					results = event.recipes;
					isMock = event.mock;
					streaming = [];
				} else if (event.type === 'error') {
					throw new UserVisibleError(t('cook_error_failed'));
				}
			}
		} catch (e) {
			// Keep any previously shown results; surface a clean inline message.
			errorMsg = e instanceof UserVisibleError ? e.message : t('cook_error_failed');
		} finally {
			loading = false;
			streaming = [];
		}
	}
</script>

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-semibold tracking-tight md:text-3xl">{t('cook_title')}</h1>

	<section class="flex flex-col gap-5">
		<div class="flex min-w-0 items-stretch gap-2 sm:gap-3">
			<Textarea
				bind:value={prompt}
				maxlength={500}
				placeholder={t('cook_prompt_placeholder')}
				aria-label={t('cook_prompt_label')}
				class="min-h-28 min-w-0 flex-1 resize-y sm:min-h-36"
				onkeydown={(event) => {
					if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !loading) {
						event.preventDefault();
						generate();
					}
				}}
			/>
			<Button
				onclick={generate}
				disabled={loading}
				aria-label={loading ? t('cook_generating') : t('cook_generate')}
				class="size-14 shrink-0 self-start sm:h-auto sm:min-h-36 sm:w-28 sm:self-stretch"
			>
				{#if loading}
					<Loader2 class="size-6 animate-spin" aria-hidden="true" />
				{:else}
					<Sparkles class="size-7" aria-hidden="true" />
				{/if}
			</Button>
		</div>

		<Card.Root>
			<Card.Content class="flex flex-col gap-4 pt-4 sm:pt-5">
				<div class="flex flex-wrap gap-2">
					{#each INTENTS as opt (opt.value)}
						<Button
							variant={intent === opt.value ? 'default' : 'outline'}
							size="sm"
							aria-pressed={intent === opt.value}
							class="h-11"
							onclick={() => (intent = opt.value)}
						>
							{t(opt.labelKey)}
						</Button>
					{/each}
				</div>
				<CookPreferences
					bind:dietary
					bind:timeBudget
					bind:householdSize
					bind:excludedIngredients
					{invalidField}
					onHouseholdBlur={() => {
						validatePreferences();
					}}
				/>
				{#if invalidField === 'householdSize'}
					<p id="cook-preferences-error" class="mt-2 text-sm text-destructive" role="alert">
						{t('cook_preferences_servings_invalid')}
					</p>
				{:else if invalidField === 'excludedIngredients'}
					<p id="cook-preferences-error" class="mt-2 text-sm text-destructive" role="alert">
						{t('cook_preferences_excluded_invalid')}
					</p>
				{/if}
			</Card.Content>
		</Card.Root>

		{#if data.inventoryCount === 0}
			<p class="text-sm text-muted-foreground">
				{t('cook_inventory_hint_pre')}
				<a class="underline underline-offset-4" href="/inventory">{t('nav_inventory')}</a>
				{t('cook_inventory_hint_post')}
			</p>
		{/if}
	</section>

	{#if errorMsg}
		<p
			role="alert"
			class="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
		>
			{errorMsg}
		</p>
	{/if}

	{#if loading && streaming.length > 0}
		<section class="flex flex-col gap-3" aria-live="polite">
			<h2 class="text-lg font-semibold">{t('cook_generating_recipes')}</h2>
			<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{#each streaming as recipe, i (i)}
					<li class="min-w-0">
						<StreamingRecipeCard {recipe} />
					</li>
				{/each}
			</ul>
		</section>
	{:else if loading && results.length === 0}
		<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
			{#each [0, 1, 2] as i (i)}
				<li class="min-w-0">
					<div class="h-40 animate-pulse rounded-xl border bg-muted/50"></div>
				</li>
			{/each}
		</ul>
		<p class="text-sm text-muted-foreground">{t('cook_generating_count', { count: 3 })}</p>
	{:else if results.length > 0}
		<section class="flex flex-col gap-3">
			<div class="flex items-center gap-2">
				<h2 class="text-lg font-semibold">{t('cook_your_recipes')}</h2>
				{#if isMock}
					<Badge variant="secondary">{t('cook_demo_badge')}</Badge>
				{/if}
			</div>
			<ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{#each results as recipe (recipe.id)}
					<li class="min-w-0">
						<RecipeCard {recipe} />
					</li>
				{/each}
			</ul>
			<p class="text-sm text-muted-foreground">{t('cook_saved_hint')}</p>
		</section>
	{/if}
</div>
