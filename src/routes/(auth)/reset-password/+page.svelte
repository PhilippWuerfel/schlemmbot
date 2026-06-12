<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import * as Card from '$lib/components/ui/card';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import PasswordInput from '$lib/auth/PasswordInput.svelte';
	import { useI18n } from '$lib/i18n/context.svelte';

	let { data, form }: PageProps = $props();

	const { t } = useI18n();
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>{t('reset_password_title')}</Card.Title>
	</Card.Header>
	<Card.Content>
		{#if !data.token}
			<p class="text-sm text-destructive">{t('reset_invalid_token')}</p>
			<p class="mt-4 text-sm">
				<a href="/forgot-password" class="text-foreground font-medium underline-offset-4 hover:underline">
					{t('forgot_password_title')}
				</a>
			</p>
		{:else}
			<form method="post" use:enhance class="flex flex-col gap-4">
				<input type="hidden" name="token" value={data.token} />
				<div class="flex flex-col gap-1.5">
					<Label for="newPassword">{t('user_new_password')}</Label>
					<PasswordInput id="newPassword" name="newPassword" autocomplete="new-password" required minlength={8} />
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="confirmPassword">{t('user_confirm_new_password')}</Label>
					<PasswordInput id="confirmPassword" name="confirmPassword" autocomplete="new-password" required minlength={8} />
				</div>
				{#if form?.error}
					<p class="text-sm text-destructive">
						{form.error}
						<a href="/forgot-password" class="text-foreground font-medium underline-offset-4 hover:underline">
							{t('forgot_password_title')}
						</a>
					</p>
				{/if}
				<Button type="submit" class="h-11 w-full">{t('reset_password_submit')}</Button>
			</form>
		{/if}
	</Card.Content>
</Card.Root>
