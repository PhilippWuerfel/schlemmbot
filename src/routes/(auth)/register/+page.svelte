<script lang="ts">
	import type { ActionData } from './$types';
	import { enhance } from '$app/forms';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import PasswordInput from '$lib/auth/PasswordInput.svelte';
	import { registerInput } from '$lib/schemas/account';
	import type { MessageKey } from '$lib/i18n/messages';
	import { useI18n } from '$lib/i18n/context.svelte';
	import { page } from '$app/state';

	let { form }: { form: ActionData } = $props();

	const { t } = useI18n();
	let next = $derived(page.url.searchParams.get('next'));

	// Inline validation mirrors the server schema (one source of truth). We compute
	// errors on blur/submit — not in an $effect — so messages appear only after a
	// field is touched, and the server stays the authoritative gate.
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let touched = $state<Record<string, boolean>>({});
	let errors = $state<Record<string, string>>({});

	function compute() {
		const result = registerInput.safeParse({ name, email, password, confirmPassword });
		const next: Record<string, string> = {};
		if (!result.success) {
			for (const issue of result.error.issues) {
				const field = String(issue.path[0] ?? '');
				if (!next[field]) next[field] = t(issue.message as MessageKey);
			}
		}
		errors = next;
	}

	function blur(field: string) {
		touched[field] = true;
		compute();
	}
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>{t('register_title')}</Card.Title>
	</Card.Header>
	<Card.Content>
		<form
			method="post"
			novalidate
			use:enhance={({ cancel }) => {
				touched = { name: true, email: true, password: true, confirmPassword: true };
				compute();
				if (Object.keys(errors).length) cancel();
				return async ({ update }) => update();
			}}
			class="flex flex-col gap-4"
		>
			<input type="hidden" name="next" value={next ?? ''} />
			<div class="flex flex-col gap-1.5">
				<Label for="name">{t('register_name')}</Label>
				<Input
					id="name"
					name="name"
					autocomplete="name"
					required
					bind:value={name}
					onblur={() => blur('name')}
				/>
				{#if touched.name && errors.name}
					<p class="text-sm text-destructive">{errors.name}</p>
				{/if}
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="email">{t('login_email')}</Label>
				<Input
					id="email"
					name="email"
					type="email"
					inputmode="email"
					autocomplete="email"
					required
					bind:value={email}
					onblur={() => blur('email')}
				/>
				{#if touched.email && errors.email}
					<p class="text-sm text-destructive">{errors.email}</p>
				{/if}
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="password">{t('login_password')}</Label>
				<PasswordInput
					id="password"
					name="password"
					autocomplete="new-password"
					required
					minlength={8}
					bind:value={password}
					onblur={() => blur('password')}
				/>
				{#if touched.password && errors.password}
					<p class="text-sm text-destructive">{errors.password}</p>
				{/if}
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="confirmPassword">{t('register_confirm_password')}</Label>
				<PasswordInput
					id="confirmPassword"
					name="confirmPassword"
					autocomplete="new-password"
					required
					minlength={8}
					bind:value={confirmPassword}
					onblur={() => blur('confirmPassword')}
				/>
				{#if touched.confirmPassword && errors.confirmPassword}
					<p class="text-sm text-destructive">{errors.confirmPassword}</p>
				{/if}
			</div>
			{#if form?.error}
				<p class="text-sm text-destructive">{form.error}</p>
			{/if}
			<Button type="submit" class="h-11 w-full">{t('register_submit')}</Button>
		</form>
	</Card.Content>
	<Card.Footer class="justify-center">
		<p class="text-sm text-muted-foreground">
			{t('register_have_account')}
			<a href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} class="text-foreground font-medium underline-offset-4 hover:underline">
				{t('login_title')}
			</a>
		</p>
	</Card.Footer>
</Card.Root>
