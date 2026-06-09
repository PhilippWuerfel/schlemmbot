<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import * as Card from '$lib/components/ui/card';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import * as Select from '$lib/components/ui/select';
	import PreferencesForm from '$lib/preferences/PreferencesForm.svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import { LOCALES, LOCALE_LABELS, isLocale } from '$lib/i18n/locales';
	import { setLanguage } from '$lib/remote-functions/preferences.remote';

	let { data, form }: PageProps = $props();

	const i18n = useI18n();
	let savingLanguage = $state(false);

	// Switch the UI instantly (setLocale writes the layout's locale override), then
	// persist to DB + cookie. The cookie keeps it across reloads; the DB keeps it
	// across devices (and feeds login reconciliation). No reload needed.
	async function changeLanguage(next: string) {
		if (!isLocale(next) || next === i18n.locale) return;
		i18n.setLocale(next);
		savingLanguage = true;
		try {
			await setLanguage(next);
		} finally {
			savingLanguage = false;
		}
	}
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
			<Card.Title>Language</Card.Title>
			<Card.Description>Sets the language of the app and AI-generated content.</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="flex max-w-xs flex-col gap-1.5">
				<Label for="language">Language</Label>
				<Select.Root
					type="single"
					value={i18n.locale}
					onValueChange={changeLanguage}
					disabled={savingLanguage}
				>
					<Select.Trigger id="language">{LOCALE_LABELS[i18n.locale]}</Select.Trigger>
					<Select.Content>
						{#each LOCALES as loc (loc)}
							<Select.Item value={loc}>{LOCALE_LABELS[loc]}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
			</div>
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
