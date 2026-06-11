<script lang="ts">
	import { page } from '$app/state';
	import type { ActionData } from './$types';
	import { enhance } from '$app/forms';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import PasswordInput from '$lib/auth/PasswordInput.svelte';
	import { useI18n } from '$lib/i18n/context.svelte';

	let { form }: { form: ActionData } = $props();

	const { t } = useI18n();

	let accountDeleted = $derived(page.url.searchParams.get('deleted') === '1');
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>{t('login_title')}</Card.Title>
	</Card.Header>
	<Card.Content>
		<form method="post" use:enhance class="flex flex-col gap-4">
			{#if accountDeleted}
				<p class="text-sm text-green-600">{t('login_account_deleted')}</p>
			{/if}
			<div class="flex flex-col gap-1.5">
				<Label for="email">{t('login_email')}</Label>
				<Input id="email" name="email" type="email" inputmode="email" autocomplete="email" required />
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="password">{t('login_password')}</Label>
				<PasswordInput id="password" name="password" required />
			</div>
			{#if form?.error}
				<p class="text-sm text-destructive">{form.error}</p>
			{/if}
			<Button type="submit" class="h-11 w-full">{t('login_submit')}</Button>
		</form>
	</Card.Content>
	<Card.Footer class="justify-center">
		<p class="text-sm text-muted-foreground">
			{t('login_no_account')}
			<a href="/register" class="text-foreground font-medium underline-offset-4 hover:underline">
				{t('register_title')}
			</a>
		</p>
	</Card.Footer>
</Card.Root>
