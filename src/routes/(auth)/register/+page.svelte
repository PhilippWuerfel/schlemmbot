<script lang="ts">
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
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>{t('register_title')}</Card.Title>
	</Card.Header>
	<Card.Content>
		<form method="post" use:enhance class="flex flex-col gap-4">
			<div class="flex flex-col gap-1.5">
				<Label for="name">{t('register_name')}</Label>
				<Input id="name" name="name" autocomplete="name" required />
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="email">{t('login_email')}</Label>
				<Input id="email" name="email" type="email" inputmode="email" autocomplete="email" required />
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="password">{t('login_password')}</Label>
				<PasswordInput id="password" name="password" required minlength={8} />
			</div>
			<div class="flex flex-col gap-1.5">
				<Label for="confirmPassword">{t('register_confirm_password')}</Label>
				<PasswordInput id="confirmPassword" name="confirmPassword" required minlength={8} />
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
			<a href="/login" class="text-foreground font-medium underline-offset-4 hover:underline">
				{t('login_title')}
			</a>
		</p>
	</Card.Footer>
</Card.Root>
