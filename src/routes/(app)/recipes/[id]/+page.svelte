<script lang="ts">
	import type { PageProps } from './$types';
	import { goto, invalidateAll } from '$app/navigation';
	import { Button } from '$lib/components/ui/button';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { ArrowLeft, Heart, MessageSquare, Pencil, Share2, Trash2 } from '@lucide/svelte';
	import { deleteRecipe, setRecipeFavorite, updateRecipe } from '$lib/remote-functions/recipe.remote';
	import { getOrCreateRecipeShare, revokeRecipeShare } from '$lib/remote-functions/recipe-share.remote';
	import RecipeContent from '$lib/recipes/RecipeContent.svelte';
	import RecipeEditForm from '$lib/recipes/RecipeEditForm.svelte';
	import ChatPanel from '$lib/recipes/ChatPanel.svelte';
	import { useI18n } from '$lib/i18n/context.svelte';
	import type { RecipeEditAction } from '$lib/recipes/types';

	let { data }: PageProps = $props();
	const { t } = useI18n();
	const recipe = $derived(data.recipe);

	let editing = $state(false);
	let deleting = $state(false);
	let deleteError = $state<string | null>(null);
	let favoriting = $state(false);
	let favoriteError = $state<string | null>(null);
	let shareToken = $derived(data.shareToken);
	let sharing = $state(false);
	let revoking = $state(false);
	let shareFeedback = $state<string | null>(null);

	const editAction: RecipeEditAction = {
		label: t('common_save_changes'),
		run: async (input) => {
			await updateRecipe({ id: recipe.id, draft: input });
			editing = false;
			await invalidateAll();
		}
	};

	function shareUrl(token: string) {
		return `${window.location.origin}/s/${token}`;
	}

	async function handleShare() {
		sharing = true;
		shareFeedback = null;
		try {
			const { token } = await getOrCreateRecipeShare(recipe.id);
			shareToken = token;
			const url = shareUrl(token);
			if (navigator.share) {
				try {
					await navigator.share({ title: recipe.title, url });
					shareFeedback = t('recipe_share_shared');
				} catch {
					shareFeedback = t('recipe_share_ready');
				}
			} else {
				shareFeedback = t('recipe_share_ready');
			}
		} catch {
			shareFeedback = t('recipe_share_error');
		} finally {
			sharing = false;
		}
	}

	async function handleCopyLink() {
		if (!shareToken) return;
		try {
			await navigator.clipboard.writeText(shareUrl(shareToken));
			shareFeedback = t('recipe_share_copied');
		} catch {
			shareFeedback = t('recipe_share_error');
		}
	}

	async function handleRevoke() {
		revoking = true;
		try {
			await revokeRecipeShare(recipe.id);
			shareToken = null;
			shareFeedback = t('recipe_share_revoked');
		} catch {
			shareFeedback = t('recipe_share_error');
		} finally {
			revoking = false;
		}
	}

	async function handleDelete() {
		deleting = true;
		deleteError = null;
		try {
			await deleteRecipe(recipe.id);
			await goto('/recipes');
		} catch {
			deleteError = t('recipe_delete_error');
			deleting = false;
		}
	}

	async function handleFavorite() {
		favoriting = true;
		favoriteError = null;
		try {
			await setRecipeFavorite({ id: recipe.id, isFavorite: !recipe.isFavorite });
			await invalidateAll();
		} catch {
			favoriteError = t('recipe_favorite_error');
		} finally {
			favoriting = false;
		}
	}
</script>

<article class="mx-auto flex max-w-2xl flex-col gap-6">
	<a href="/recipes" class="inline-flex min-h-11 min-w-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-0 sm:min-w-0">
		<ArrowLeft class="size-4" aria-hidden="true" /> {t('recipe_back_to_recipes')}
	</a>

	{#if editing}
		<RecipeEditForm {recipe} action={editAction} onCancel={() => (editing = false)} />
	{:else}
		<RecipeContent {recipe}>
			{#snippet actions()}
				<Button
					variant={recipe.isFavorite ? 'default' : 'outline'}
					size="sm"
					aria-pressed={recipe.isFavorite}
					aria-busy={favoriting}
					disabled={favoriting}
					onclick={handleFavorite}
				>
					<Heart class="size-4" fill={recipe.isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
					{t('recipe_favorite')}
				</Button>
				<Button variant="outline" size="sm" disabled={sharing} onclick={handleShare}>
					<Share2 class="size-4" aria-hidden="true" /> {sharing ? t('recipe_sharing') : t('recipe_share')}
				</Button>
				<Button variant="outline" size="sm" onclick={() => (editing = true)}>
					<Pencil class="size-4" aria-hidden="true" /> {t('recipe_edit')}
				</Button>
				<AlertDialog.Root>
					<AlertDialog.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="outline" size="sm" class="text-destructive">
								<Trash2 class="size-4" aria-hidden="true" /> {t('recipe_delete')}
							</Button>
						{/snippet}
					</AlertDialog.Trigger>
					<AlertDialog.Content>
						<AlertDialog.Header><AlertDialog.Title>{t('recipe_delete_title')}</AlertDialog.Title><AlertDialog.Description>{t('recipe_delete_desc', { title: recipe.title })}</AlertDialog.Description></AlertDialog.Header>
						<AlertDialog.Footer><AlertDialog.Cancel disabled={deleting}>{t('common_cancel')}</AlertDialog.Cancel><AlertDialog.Action type="button" variant="destructive" disabled={deleting} onclick={handleDelete}>{deleting ? t('recipe_deleting') : t('recipe_delete')}</AlertDialog.Action></AlertDialog.Footer>
					</AlertDialog.Content>
				</AlertDialog.Root>
				{#if shareToken}
					<div class="flex basis-full flex-col gap-2 rounded-lg border p-2 sm:flex-row sm:items-center">
						<p class="min-w-0 flex-1 text-sm text-muted-foreground">{t('recipe_share_active')}</p>
						<Button variant="outline" onclick={handleCopyLink}>{t('recipe_share_copy')}</Button>
						<AlertDialog.Root>
							<AlertDialog.Trigger>
								{#snippet child({ props })}
									<Button {...props} variant="outline" class="text-destructive">
										<Trash2 class="size-4" aria-hidden="true" /> {t('recipe_share_revoke')}
									</Button>
								{/snippet}
							</AlertDialog.Trigger>
							<AlertDialog.Content>
								<AlertDialog.Header><AlertDialog.Title>{t('recipe_share_revoke_title')}</AlertDialog.Title><AlertDialog.Description>{t('recipe_share_revoke_desc')}</AlertDialog.Description></AlertDialog.Header>
								<AlertDialog.Footer><AlertDialog.Cancel disabled={revoking}>{t('common_cancel')}</AlertDialog.Cancel><AlertDialog.Action type="button" variant="destructive" disabled={revoking} onclick={handleRevoke}>{revoking ? t('recipe_share_revoking') : t('recipe_share_revoke')}</AlertDialog.Action></AlertDialog.Footer>
							</AlertDialog.Content>
						</AlertDialog.Root>
					</div>
				{/if}
			{/snippet}
		</RecipeContent>

		{#if shareFeedback}<p class="text-sm text-muted-foreground" role="status">{shareFeedback}</p>{/if}
		{#if favoriteError}<p class="text-sm text-destructive" role="alert">{favoriteError}</p>{/if}
		{#if deleteError}<p class="text-sm text-destructive" role="alert">{deleteError}</p>{/if}

		<section class="flex flex-col gap-3 border-t pt-6">
			<h2 class="flex items-center gap-2 text-lg font-semibold"><MessageSquare class="size-5" aria-hidden="true" /> {t('recipe_ask')}</h2>
			<ChatPanel recipeId={recipe.id} initialMessages={data.messages} />
		</section>
	{/if}
</article>
