<script lang='ts'>
	import { page } from '$app/state';
	import type { ActionData } from './$types';
	import { enhance } from '$app/forms';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';

	let { form }: { form: ActionData } = $props();

	let accountDeleted = $derived(page.url.searchParams.get('deleted') === '1');
</script>

<h1>Login</h1>
{#if accountDeleted}
	<p style="color: green">Your account has been deleted.</p>
{/if}
<form method="post" use:enhance>
	<Label>
		Email
		<Input type="email" name="email" />
	</Label>
	<Label>
		Password
		<Input type="password" name="password" />
	</Label>
	
	<Button type="submit">Login</Button>
</form>
{#if form?.error}
<p style="color: red">{form.error}</p>
{/if}