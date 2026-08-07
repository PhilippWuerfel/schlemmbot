<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import * as Card from '$lib/components/ui/card';
	import { Label } from '$lib/components/ui/label';
	import { Button } from '$lib/components/ui/button';
	import { Separator } from '$lib/components/ui/separator';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import * as Select from '$lib/components/ui/select';
	import PreferencesForm from '$lib/preferences/PreferencesForm.svelte';
	import PasswordInput from '$lib/auth/PasswordInput.svelte';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { changePasswordInput } from '$lib/schemas/account';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { MessageKey } from '$lib/i18n/messages';
	import { LOCALES, LOCALE_LABELS, isLocale } from '$lib/i18n/locales';
	import { setLanguage } from '$lib/remote-functions/preferences.remote';

	let { data, form }: PageProps = $props();

	const i18n = useI18n();
	const { t } = i18n;
	let savingLanguage = $state(false);
	let deleteDialogOpen = $state(false);

	// Change-password inline validation mirrors login/register: errors computed on
	// blur/submit (not in an $effect), invalid submits cancelled client-side, server
	// still authoritative. Cleared on a successful change.
	let currentPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let pwTouched = $state<Record<string, boolean>>({});
	let pwErrors = $state<Record<string, string>>({});

	function computePw() {
		const result = changePasswordInput.safeParse({ currentPassword, newPassword, confirmPassword });
		const next: Record<string, string> = {};
		if (!result.success) {
			for (const issue of result.error.issues) {
				const field = String(issue.path[0] ?? '');
				if (!next[field]) next[field] = t(issue.message as MessageKey);
			}
		}
		pwErrors = next;
	}

	function pwBlur(field: string) {
		pwTouched[field] = true;
		computePw();
	}

	function resetPw() {
		currentPassword = '';
		newPassword = '';
		confirmPassword = '';
		pwTouched = {};
		pwErrors = {};
	}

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

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-semibold tracking-tight md:text-3xl">{t('user_title')}</h1>

	<div class="grid items-start gap-6 lg:grid-cols-2">
	<Card.Root>
		<Card.Header>
			<Card.Title>{t('user_preferences_title')}</Card.Title>
			<Card.Description>{t('user_preferences_desc')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<PreferencesForm preferences={data.preferences} />
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>{t('user_language_title')}</Card.Title>
			<Card.Description>{t('user_language_desc')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="flex max-w-xs flex-col gap-1.5">
				<Label for="language">{t('user_language_title')}</Label>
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

	<Card.Root class="lg:col-span-2">
		<Card.Header>
			<Card.Title>{t('user_account_title')}</Card.Title>
		</Card.Header>
		<Card.Content class="flex max-w-2xl flex-col gap-6">
			<form method="post" action="?/changeEmail" use:enhance class="flex flex-col gap-3">
				<h3 class="font-medium">{t('change_email_title')}</h3>
				<div class="flex flex-col gap-1">
					<span class="text-sm text-muted-foreground">{t('change_email_current')}</span>
					<div class="flex items-center gap-2">
						<span>{data.user.email}</span>
						{#if data.emailVerified}
							<Badge variant="secondary">{t('user_email_verified')}</Badge>
						{:else}
							<Badge variant="destructive">{t('user_email_unverified')}</Badge>
						{/if}
					</div>
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="newEmail">{t('change_email_new_label')}</Label>
					<Input id="newEmail" name="newEmail" type="email" required />
				</div>
				{#if form?.emailError}
					<p class="text-sm text-destructive">{form.emailError}</p>
				{/if}
				{#if form?.emailChangeRequested}
					<!-- Two-step for verified emails (confirm from the current inbox first);
					     unverified emails get the single verify link at the new address. -->
					<p class="text-sm text-green-600">
						{data.emailVerified ? t('change_email_confirm_current') : t('change_email_check_inbox')}
					</p>
				{/if}
				<Button type="submit" variant="outline" class="w-fit">{t('change_email_submit')}</Button>
			</form>

			<Separator />

			<form
				method="post"
				action="?/changePassword"
				novalidate
				use:enhance={({ cancel }) => {
					pwTouched = { currentPassword: true, newPassword: true, confirmPassword: true };
					computePw();
					if (Object.keys(pwErrors).length) cancel();
					return async ({ update, result }) => {
						await update();
						if (result.type === 'success') resetPw();
					};
				}}
				class="flex flex-col gap-3"
			>
				<h3 class="font-medium">{t('user_change_password')}</h3>
				<div class="flex flex-col gap-1.5">
					<Label for="currentPassword">{t('user_current_password')}</Label>
					<PasswordInput
						id="currentPassword"
						name="currentPassword"
						autocomplete="current-password"
						required
						bind:value={currentPassword}
						onblur={() => pwBlur('currentPassword')}
					/>
					{#if pwTouched.currentPassword && pwErrors.currentPassword}
						<p class="text-sm text-destructive">{pwErrors.currentPassword}</p>
					{/if}
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="newPassword">{t('user_new_password')}</Label>
					<PasswordInput
						id="newPassword"
						name="newPassword"
						autocomplete="new-password"
						required
						minlength={8}
						bind:value={newPassword}
						onblur={() => pwBlur('newPassword')}
					/>
					{#if pwTouched.newPassword && pwErrors.newPassword}
						<p class="text-sm text-destructive">{pwErrors.newPassword}</p>
					{/if}
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="confirmNewPassword">{t('user_confirm_new_password')}</Label>
					<PasswordInput
						id="confirmNewPassword"
						name="confirmPassword"
						autocomplete="new-password"
						required
						minlength={8}
						bind:value={confirmPassword}
						onblur={() => pwBlur('confirmPassword')}
					/>
					{#if pwTouched.confirmPassword && pwErrors.confirmPassword}
						<p class="text-sm text-destructive">{pwErrors.confirmPassword}</p>
					{/if}
				</div>
				{#if form?.passwordError}
					<p class="text-sm text-destructive">{form.passwordError}</p>
				{/if}
				{#if form?.passwordSuccess}
					<p class="text-sm text-green-600">{t('user_password_changed')}</p>
				{/if}
				<Button type="submit" variant="outline" class="w-fit">{t('user_update_password')}</Button>
			</form>

			<Separator />

			<form method="post" action="?/logout" use:enhance>
				<Button type="submit" variant="destructive">{t('user_logout')}</Button>
			</form>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-destructive">
		<Card.Header>
			<Card.Title class="text-destructive">{t('user_danger_title')}</Card.Title>
			<Card.Description>{t('user_danger_desc')}</Card.Description>
		</Card.Header>
		<Card.Content>
			<form
				id="delete-account-form"
				method="post"
				action="?/deleteAccount"
				use:enhance={() =>
					({ result, update }) => {
						// Close the confirm dialog when the server rejects (e.g. wrong password);
						// the error renders beneath the form, outside the dialog.
						if (result.type === 'failure') deleteDialogOpen = false;
						return update();
					}}
				class="flex flex-col gap-3"
			>
				<div class="flex flex-col gap-1.5">
					<Label for="deletePassword">{t('user_confirm_password')}</Label>
					<PasswordInput id="deletePassword" name="password" autocomplete="current-password" required />
				</div>
				{#if form?.deleteError}
					<p class="text-sm text-destructive">{form.deleteError}</p>
				{/if}
				<AlertDialog.Root bind:open={deleteDialogOpen}>
					<AlertDialog.Trigger>
						{#snippet child({ props })}
							<Button {...props} type="button" variant="destructive" class="w-fit">
								{t('user_delete_account')}
							</Button>
						{/snippet}
					</AlertDialog.Trigger>
					<AlertDialog.Content>
						<AlertDialog.Header>
							<AlertDialog.Title>{t('user_delete_account_title')}</AlertDialog.Title>
							<AlertDialog.Description>
								{t('user_delete_account_desc')}
							</AlertDialog.Description>
						</AlertDialog.Header>
						<AlertDialog.Footer>
							<AlertDialog.Cancel>{t('common_cancel')}</AlertDialog.Cancel>
							<AlertDialog.Action form="delete-account-form" type="submit" variant="destructive">
								{t('user_delete_account')}
							</AlertDialog.Action>
						</AlertDialog.Footer>
					</AlertDialog.Content>
				</AlertDialog.Root>
			</form>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>{t('user_legal')}</Card.Title>
		</Card.Header>
		<Card.Content class="flex flex-col">
			<a href="/about" class="flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">{t('footer_about')}</a>
			<a href="/imprint" class="flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">{t('footer_imprint')}</a>
			<a href="/privacy" class="flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">{t('footer_privacy')}</a>
		</Card.Content>
	</Card.Root>
	</div>

	<p class="text-muted-foreground text-center text-xs">{t('credits_ingredient_data')}</p>
</div>
