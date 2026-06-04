<script lang='ts'>
	import type { ActionData } from './$types';
	import { enhance } from '$app/forms';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';

	let { form }: { form: ActionData } = $props();
</script>

<h1>Register</h1>
<form method="post" use:enhance>
	<Label>
		Email
		<Input type="email" name="email" />
	</Label>
	<Label>
		Password
		<Input type="password" name="password" />
	</Label>
	<Label>
		Name
		<Input name="name" />
	</Label>
	<Button type="submit">Register</Button>
</form>
{#if form?.error}
<p style="color: red">{form.error}</p>
{/if}