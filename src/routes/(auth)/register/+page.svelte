<script lang='ts'>
	import type { ActionData } from './$types';
	import { enhance } from '$app/forms';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { useI18n } from '$lib/i18n/context.svelte';

	let { form }: { form: ActionData } = $props();

	const { t } = useI18n();
</script>

<h1>{t('register_title')}</h1>
<form method="post" use:enhance>
	<Label>
		{t('login_email')}
		<Input type="email" name="email" />
	</Label>
	<Label>
		{t('login_password')}
		<Input type="password" name="password" />
	</Label>
	<Label>
		{t('register_name')}
		<Input name="name" />
	</Label>
	<Button type="submit">{t('register_submit')}</Button>
</form>
{#if form?.error}
<p style="color: red">{form.error}</p>
{/if}