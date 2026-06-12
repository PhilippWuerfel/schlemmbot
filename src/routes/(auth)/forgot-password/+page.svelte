<script lang="ts">
	import type { ActionData } from './$types';
	import { enhance } from '$app/forms';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { useI18n } from '$lib/i18n/context.svelte';

	let { form }: { form: ActionData } = $props();

	const { t } = useI18n();
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>{t('forgot_password_title')}</Card.Title>
		<Card.Description>{t('forgot_password_intro')}</Card.Description>
	</Card.Header>
	<Card.Content>
		<form method="post" use:enhance class="flex flex-col gap-4">
			<div class="flex flex-col gap-1.5">
				<Label for="email">{t('login_email')}</Label>
				<Input id="email" name="email" type="email" inputmode="email" autocomplete="email" required />
			</div>
			{#if form?.sent}
				<p class="text-sm text-green-600">{t('forgot_password_sent')}</p>
			{:else if form?.error}
				<p class="text-sm text-destructive">{form.error}</p>
			{/if}
			<Button type="submit" class="h-11 w-full">{t('forgot_password_submit')}</Button>
		</form>
	</Card.Content>
	<Card.Footer class="justify-center">
		<a href="/login" class="text-sm text-muted-foreground underline-offset-4 hover:underline">
			{t('login_title')}
		</a>
	</Card.Footer>
</Card.Root>
