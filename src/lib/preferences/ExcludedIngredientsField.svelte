<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Sheet from '$lib/components/ui/sheet';
	import { useI18n } from '$lib/i18n/context.svelte';
	import {
		MAX_EXCLUDED_INGREDIENTS,
		MAX_EXCLUDED_INGREDIENT_LENGTH
	} from '$lib/schemas/preferences';
	import { Plus, X } from '@lucide/svelte';

	const INLINE_EXCLUDED_INGREDIENTS = 3;

	interface Props {
		id: string;
		excludedIngredients: string[];
		invalid?: boolean;
		errorId?: string;
		showDescription?: boolean;
	}

	let {
		id,
		excludedIngredients = $bindable(),
		invalid = false,
		errorId,
		showDescription = false
	}: Props = $props();

	const { t } = useI18n();
	let draft = $state('');
	let sheetOpen = $state(false);
	let inputRef = $state<HTMLInputElement | null>(null);
	let sheetTriggerRef = $state<HTMLButtonElement | null>(null);
	let visibleIngredients = $derived(excludedIngredients.slice(0, INLINE_EXCLUDED_INGREDIENTS));
	let hiddenIngredientCount = $derived(
		Math.max(0, excludedIngredients.length - INLINE_EXCLUDED_INGREDIENTS)
	);
	let descriptionId = $derived(`${id}-description`);
	let describedBy = $derived(
		[showDescription ? descriptionId : null, invalid ? errorId : null].filter(Boolean).join(' ') ||
			undefined
	);

	function add() {
		if (excludedIngredients.length >= MAX_EXCLUDED_INGREDIENTS) return;
		const value = draft.trim();
		if (value && !excludedIngredients.includes(value)) {
			excludedIngredients = [...excludedIngredients, value];
		}
		draft = '';
	}

	function remove(value: string) {
		excludedIngredients = excludedIngredients.filter((ingredient) => ingredient !== value);
	}
</script>

<div class="flex flex-col gap-2">
	<Label for={id}>{t('pref_excluded_ingredients')}</Label>
	<div class="flex items-center gap-2">
		<Input
			{id}
			bind:ref={inputRef}
			bind:value={draft}
			placeholder={t('pref_excluded_ingredient_placeholder')}
			maxlength={MAX_EXCLUDED_INGREDIENT_LENGTH}
			class="h-11"
			aria-invalid={invalid}
			aria-describedby={describedBy}
			onkeydown={(event) => {
				if (event.key === 'Enter') {
					event.preventDefault();
					add();
				}
			}}
		/>
		<Button
			type="button"
			variant="outline"
			size="icon"
			class="size-11 shrink-0"
			disabled={excludedIngredients.length >= MAX_EXCLUDED_INGREDIENTS}
			aria-label={t('pref_add_excluded_ingredient')}
			onclick={add}
		>
			<Plus aria-hidden="true" />
		</Button>
	</div>

	{#if showDescription}
		<p id={descriptionId} class="text-sm text-muted-foreground">
			{t('pref_excluded_ingredients_hint')}
		</p>
	{/if}

	{#if visibleIngredients.length > 0}
		<div class="flex flex-wrap items-center gap-2">
			{#each visibleIngredients as ingredient (ingredient)}
				<Badge variant="secondary" class="min-h-11 max-w-full gap-1 pl-3">
					<span class="max-w-40 truncate sm:max-w-56" title={ingredient}>{ingredient}</span>
					<button
						type="button"
						aria-label={t('pref_remove_excluded_ingredient', { ingredient })}
						onclick={() => remove(ingredient)}
						class="inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					>
						<X class="size-4" aria-hidden="true" />
					</button>
				</Badge>
			{/each}
			{#if hiddenIngredientCount > 0}
				<Button
					bind:ref={sheetTriggerRef}
					type="button"
					variant="outline"
					class="h-11"
					onclick={() => (sheetOpen = true)}
				>
					{t('pref_more_excluded', { count: hiddenIngredientCount })}
				</Button>
			{/if}
		</div>
	{/if}
</div>

<Sheet.Root bind:open={sheetOpen}>
	<Sheet.Content
		side="bottom"
		showCloseButton={false}
		class="mx-auto max-h-[80dvh] max-w-2xl rounded-t-xl pb-[env(safe-area-inset-bottom)]"
		onCloseAutoFocus={(event) => {
			event.preventDefault();
			(sheetTriggerRef?.isConnected ? sheetTriggerRef : inputRef)?.focus();
		}}
	>
		<Sheet.Header>
			<Sheet.Title>{t('pref_all_excluded')}</Sheet.Title>
			<Sheet.Description>{t('pref_excluded_ingredients_hint')}</Sheet.Description>
		</Sheet.Header>
		<ul class="min-h-0 overflow-y-auto px-4">
			{#each excludedIngredients as ingredient (ingredient)}
				<li class="flex min-h-11 items-center gap-3 border-b py-1 last:border-b-0">
					<span class="min-w-0 flex-1 break-words">{ingredient}</span>
					<Button
						type="button"
						variant="ghost"
						class="size-11 shrink-0"
						aria-label={t('pref_remove_excluded_ingredient', { ingredient })}
						onclick={() => remove(ingredient)}
					>
						<X class="size-4" aria-hidden="true" />
					</Button>
				</li>
			{/each}
		</ul>
		<Sheet.Footer class="px-4">
			<Button type="button" class="h-11 w-full" onclick={() => (sheetOpen = false)}>
				{t('common_done')}
			</Button>
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>
