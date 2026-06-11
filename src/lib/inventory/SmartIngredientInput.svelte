<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { useI18n } from '$lib/i18n/context.svelte';
	import { parse } from './parse';
	import { searchIngredients } from '$lib/remote-functions/ingredient.remote';

	type Suggestion = { id: string; nameDe: string; nameEn: string; isRaw: boolean };
	type SubmitValues = {
		name: string;
		quantity: number | null;
		unit: string | null;
	};

	type Props = { submitLabel: string; onsubmit: (values: SubmitValues) => Promise<void> };
	let { submitLabel, onsubmit }: Props = $props();

	const i18n = useI18n();
	const { t } = i18n;

	let text = $state('');
	let suggestions = $state<Suggestion[]>([]);
	let open = $state(false);
	let activeIndex = $state(-1);
	let searching = $state(false);
	// True only once a completed search for the current term returned zero rows —
	// not during the debounce window, and never right after a pick. Drives the
	// "no matches" hint without it flashing while the user is still typing.
	let noMatches = $state(false);
	let error = $state<string | null>(null);
	let saving = $state(false);

	// Live, framework-free split of the text field — drives the preview chips.
	const parsed = $derived(parse(text));

	let debounce: ReturnType<typeof setTimeout> | undefined;

	function formatQuantity(q: number): string {
		const s = String(q);
		return i18n.locale === 'de' ? s.replace('.', ',') : s;
	}

	function nameOf(s: Suggestion): string {
		return i18n.locale === 'de' ? s.nameDe : s.nameEn;
	}

	function onInput(value: string) {
		text = value;
		// The text changed, so any prior "no matches" verdict is stale.
		noMatches = false;
		const term = parse(value).name.trim();
		clearTimeout(debounce);
		if (term.length < 2) {
			suggestions = [];
			open = false;
			return;
		}
		debounce = setTimeout(runSearch, 150);
	}

	async function runSearch() {
		const term = parse(text).name.trim();
		const locale = i18n.locale;
		searching = true;
		try {
			suggestions = await searchIngredients({ term, locale, limit: 8 });
			open = suggestions.length > 0;
			noMatches = suggestions.length === 0;
			activeIndex = -1;
		} catch {
			suggestions = [];
			open = false;
			noMatches = false;
		} finally {
			searching = false;
		}
	}

	function select(s: Suggestion) {
		const p = parse(text);
		const qty = p.quantity != null ? formatQuantity(p.quantity) : '';
		// Selecting just fills the canonical localized name (spelling / normalization
		// help), keeping the parsed quantity + unit. Nothing is linked or stored.
		text = [qty, p.unit, nameOf(s)].filter(Boolean).join(' ');
		suggestions = [];
		open = false;
		noMatches = false;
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
			select(suggestions[activeIndex]);
		} else if (event.key === 'Escape') {
			open = false;
		}
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		const p = parse(text);
		if (!p.name) {
			error = t('common_invalid_input');
			return;
		}
		saving = true;
		try {
			await onsubmit({ name: p.name, quantity: p.quantity, unit: p.unit });
			text = '';
			suggestions = [];
			open = false;
			noMatches = false;
		} catch {
			error = t('common_could_not_save');
		} finally {
			saving = false;
		}
	}
</script>

<form class="flex flex-col gap-3" onsubmit={handleSubmit}>
	<div class="relative flex flex-col gap-1.5">
		<Label for="smart-input">{t('inventory_smart_label')}</Label>
		<Input
			id="smart-input"
			role="combobox"
			aria-expanded={open}
			aria-controls="smart-listbox"
			aria-autocomplete="list"
			aria-activedescendant={open && activeIndex >= 0 ? `smart-opt-${activeIndex}` : undefined}
			autocomplete="off"
			placeholder={t('inventory_smart_placeholder')}
			value={text}
			oninput={(e) => onInput(e.currentTarget.value)}
			onkeydown={onKeydown}
			onfocus={() => {
				if (suggestions.length) open = true;
			}}
			onblur={() => setTimeout(() => (open = false), 120)}
		/>

		{#if open && suggestions.length}
			<ul
				id="smart-listbox"
				role="listbox"
				class="bg-popover text-popover-foreground absolute top-full z-50 mt-1 max-h-64 w-full overflow-auto rounded-md border p-1 shadow-md"
			>
				{#each suggestions as s, i (s.id)}
					<li
						id="smart-opt-{i}"
						role="option"
						aria-selected={i === activeIndex}
						class="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm {i ===
						activeIndex
							? 'bg-accent text-accent-foreground'
							: ''}"
						onmousedown={(e) => {
							e.preventDefault();
							select(s);
						}}
						onmouseenter={() => (activeIndex = i)}
					>
						<span class="truncate">{nameOf(s)}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	{#if parsed.name || parsed.quantity != null || parsed.unit}
		<div class="flex flex-wrap gap-2">
			{#if parsed.quantity != null}
				<Badge variant="secondary">{t('form_quantity')}: {formatQuantity(parsed.quantity)}</Badge>
			{/if}
			{#if parsed.unit}
				<Badge variant="secondary">{t('form_unit')}: {parsed.unit}</Badge>
			{/if}
			{#if parsed.name}
				<Badge variant="secondary">{t('form_name')}: {parsed.name}</Badge>
			{/if}
		</div>
	{/if}

	{#if searching}
		<p class="text-muted-foreground text-sm">{t('inventory_smart_searching')}</p>
	{:else if noMatches}
		<p class="text-muted-foreground text-sm">{t('inventory_smart_no_matches')}</p>
	{/if}

	{#if error}
		<p class="text-destructive text-sm">{error}</p>
	{/if}

	<Button type="submit" disabled={saving || !parsed.name}>
		{saving ? t('common_saving') : submitLabel}
	</Button>
</form>
