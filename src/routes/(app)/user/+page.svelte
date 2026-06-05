<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import PreferencesForm from '$lib/preferences/PreferencesForm.svelte';

	let { data, form }: PageProps = $props();
</script>

<div class="mx-auto flex max-w-2xl flex-col gap-6">
	<h1 class="text-2xl font-semibold">User</h1>

	<Card.Root>
		<Card.Header>
			<Card.Title>Preferences</Card.Title>
			<Card.Description>Used to tailor recipe suggestions.</Card.Description>
		</Card.Header>
		<Card.Content>
			<PreferencesForm preferences={data.preferences} />
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Account</Card.Title>
		</Card.Header>
		<Card.Content class="flex flex-col gap-6">
			<div class="flex flex-col gap-1">
				<span class="text-sm text-muted-foreground">Email</span>
				<span>{data.user.email}</span>
			</div>

			<Separator />

			<form method="post" action="?/changePassword" use:enhance class="flex flex-col gap-3">
				<h3 class="font-medium">Change password</h3>
				<div class="flex flex-col gap-1.5">
					<Label for="currentPassword">Current password</Label>
					<Input id="currentPassword" name="currentPassword" type="password" required />
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="newPassword">New password</Label>
					<Input id="newPassword" name="newPassword" type="password" required minlength={8} />
				</div>
				{#if form?.passwordError}
					<p class="text-sm text-destructive">{form.passwordError}</p>
				{/if}
				{#if form?.passwordSuccess}
					<p class="text-sm text-green-600">Password changed.</p>
				{/if}
				<Button type="submit" variant="outline" class="w-fit">Update password</Button>
			</form>

			<Separator />

			<form method="post" action="?/logout" use:enhance>
				<Button type="submit" variant="destructive">Log out</Button>
			</form>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-destructive">
		<Card.Header>
			<Card.Title class="text-destructive">Danger zone</Card.Title>
			<Card.Description>Permanently delete your account and all of your data.</Card.Description>
		</Card.Header>
		<Card.Content>
			<form
				id="delete-account-form"
				method="post"
				action="?/deleteAccount"
				use:enhance
				class="flex flex-col gap-3"
			>
				<div class="flex flex-col gap-1.5">
					<Label for="deletePassword">Confirm your password</Label>
					<Input id="deletePassword" name="password" type="password" required />
				</div>
				{#if form?.deleteError}
					<p class="text-sm text-destructive">{form.deleteError}</p>
				{/if}
				<AlertDialog.Root>
					<AlertDialog.Trigger>
						{#snippet child({ props })}
							<Button {...props} type="button" variant="destructive" class="w-fit">
								Delete account
							</Button>
						{/snippet}
					</AlertDialog.Trigger>
					<AlertDialog.Content>
						<AlertDialog.Header>
							<AlertDialog.Title>Delete your account?</AlertDialog.Title>
							<AlertDialog.Description>
								This permanently deletes your account and all your recipes, inventory, and
								preferences. This cannot be undone.
							</AlertDialog.Description>
						</AlertDialog.Header>
						<AlertDialog.Footer>
							<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
							<AlertDialog.Action form="delete-account-form" type="submit" variant="destructive">
								Delete account
							</AlertDialog.Action>
						</AlertDialog.Footer>
					</AlertDialog.Content>
				</AlertDialog.Root>
			</form>
		</Card.Content>
	</Card.Root>
</div>
