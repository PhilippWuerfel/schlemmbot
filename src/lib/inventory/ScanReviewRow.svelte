<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { X } from '@lucide/svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import { searchIngredients } from '$lib/remote-functions/ingredient.remote';
	import type { ReviewRow } from './types';

	// `row` is a reactive item from the parent's $state array; we mutate its fields in
	// place (Svelte 5 deep proxies propagate it back) so "Add all" reads the edits.
	type Props = { row: ReviewRow; onremove: () => void };
	let { row, onremove }: Props = $props();

	type Suggestion = { id: string; nameDe: string; nameEn: string; isRaw: boolean };

	const i18n = useI18n();
	const { t } = i18n;

	let suggestions = $state<Suggestion[]>([]);
	let open = $state(false);
	let activeIndex = $state(-1);
	let debounce: ReturnType<typeof setTimeout> | undefined;

	const nameOf = (s: Suggestion) => (i18n.locale === 'de' ? s.nameDe : s.nameEn);
	const inputId = $derived(`scan-name-${row.key}`);
	const listboxId = $derived(`scan-listbox-${row.key}`);

	// Same autocomplete path as SmartIngredientInput — the detected name is searched
	// against the BLS table (pg_trgm) so a correction snaps to a canonical spelling.
	function onNameInput(value: string) {
		row.name = value;
		activeIndex = -1;
		clearTimeout(debounce);
		const term = value.trim();
		if (term.length < 2) {
			suggestions = [];
			open = false;
			return;
		}
		debounce = setTimeout(async () => {
			try {
				suggestions = await searchIngredients({ term, locale: i18n.locale, limit: 6 });
				open = suggestions.length > 0;
				activeIndex = -1;
			} catch {
				suggestions = [];
				open = false;
			}
		}, 150);
	}

	function pick(s: Suggestion) {
		row.name = nameOf(s);
		suggestions = [];
		open = false;
		activeIndex = -1;
	}

	function onKeydown(event: KeyboardEvent) {
		if (!open || suggestions.length === 0) return;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			activeIndex = (activeIndex + 1) % suggestions.length;
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			activeIndex = (activeIndex - 1 + suggestions.length) % suggestions.length;
		} else if (event.key === 'Enter' && activeIndex >= 0) {
			event.preventDefault();
			pick(suggestions[activeIndex]);
		} else if (event.key === 'Escape') {
			open = false;
			activeIndex = -1;
		}
	}
</script>

<li class="flex flex-wrap items-start gap-2 p-3">
	<div class="relative min-w-0 flex-1 basis-full sm:basis-48">
		<Input
			id={inputId}
			role="combobox"
			aria-expanded={open}
			aria-controls={listboxId}
			aria-autocomplete="list"
			aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
			aria-label={t('form_name')}
			autocomplete="off"
			value={row.name}
			oninput={(e) => onNameInput(e.currentTarget.value)}
			onkeydown={onKeydown}
			onfocus={() => {
				if (suggestions.length) open = true;
			}}
			onblur={() => setTimeout(() => (open = false), 120)}
		/>
		{#if open && suggestions.length}
			<ul
				id={listboxId}
				role="listbox"
				class="bg-popover text-popover-foreground absolute top-full z-50 mt-1 max-h-56 w-full overflow-auto rounded-md border p-1 shadow-md"
			>
				{#each suggestions as s, index (s.id)}
					<li
						id={`${listboxId}-option-${index}`}
						role="option"
						aria-selected={index === activeIndex}
						class="flex min-h-11 cursor-pointer items-center rounded-sm px-3 py-2 text-sm {index ===
						activeIndex
							? 'bg-accent text-accent-foreground'
							: 'hover:bg-accent hover:text-accent-foreground'}"
						onmousedown={(e) => {
							e.preventDefault();
							pick(s);
						}}
						onmouseenter={() => (activeIndex = index)}
					>
						<span class="truncate">{nameOf(s)}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	<Input
		class="w-20"
		inputmode="decimal"
		aria-label={t('form_quantity')}
		placeholder={t('form_quantity')}
		bind:value={row.quantity}
	/>
	<Input
		class="w-20"
		aria-label={t('form_unit')}
		placeholder={t('form_unit')}
		bind:value={row.unit}
	/>

	{#if row.confidence === 'low'}
		<Badge variant="outline" class="self-center text-muted-foreground">
			{t('inventory_scan_confidence_low')}
		</Badge>
	{/if}

	<Button
		type="button"
		variant="ghost"
		size="icon"
		class="size-11 self-center"
		aria-label={t('inventory_scan_remove_aria', { name: row.name })}
		onclick={onremove}
	>
		<X class="size-4" />
	</Button>
</li>
