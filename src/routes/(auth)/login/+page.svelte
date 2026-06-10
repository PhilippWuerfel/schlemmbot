<script lang='ts'>
	import { page } from '$app/state';
	import type { ActionData } from './$types';
	import { enhance } from '$app/forms';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { useI18n } from '$lib/i18n/context.svelte';

	let { form }: { form: ActionData } = $props();

	const { t } = useI18n();

	let accountDeleted = $derived(page.url.searchParams.get('deleted') === '1');
</script>

<h1>{t('login_title')}</h1>
{#if accountDeleted}
	<p style="color: green">{t('login_account_deleted')}</p>
{/if}
<form method="post" use:enhance>
	<Label>
		{t('login_email')}
		<Input type="email" name="email" />
	</Label>
	<Label>
		{t('login_password')}
		<Input type="password" name="password" />
	</Label>

	<Button type="submit">{t('login_submit')}</Button>
</form>
{#if form?.error}
<p style="color: red">{form.error}</p>
{/if}