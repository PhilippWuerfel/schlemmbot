<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { Loader2, Send } from '@lucide/svelte';
	import { CHAT_MESSAGE_MAX } from '$lib/schemas/chat';
	import type { ChatMessageDto } from '$lib/recipes/types';

	let {
		recipeId,
		initialMessages,
		onPropose
	}: {
		recipeId: string;
		initialMessages: ChatMessageDto[];
		onPropose: (changeSummary: string) => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let messages = $state<ChatMessageDto[]>([...initialMessages]);
	let input = $state('');
	let sending = $state(false);
	let streamingText = $state(''); // the in-flight assistant reply
	let errorMsg = $state<string | null>(null);

	async function send() {
		const message = input.trim();
		if (!message || sending) return;
		input = '';
		errorMsg = null;
		streamingText = '';
		// Optimistically show the user's turn (id is local-only until reload).
		messages = [...messages, { id: `local-${messages.length}`, role: 'user', content: message }];
		sending = true;
		try {
			const res = await fetch(`/recipes/${recipeId}/chat`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ message })
			});
			if (!res.ok || !res.body) {
				let m = 'Chat is temporarily unavailable. Please try again.';
				try {
					const data = await res.json();
					if (data?.message) m = data.message;
				} catch {
					/* keep default */
				}
				throw new Error(m);
			}

			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let buffer = '';
			let done = false;
			let proposed: string | null = null;
			while (!done) {
				const chunk = await reader.read();
				done = chunk.done;
				buffer += decoder.decode(chunk.value, { stream: !done });
				let nl: number;
				while ((nl = buffer.indexOf('\n')) !== -1) {
					const line = buffer.slice(0, nl).trim();
					buffer = buffer.slice(nl + 1);
					if (!line) continue;
					const event = JSON.parse(line);
					if (event.type === 'text') {
						streamingText += event.delta;
					} else if (event.type === 'propose') {
						proposed = event.changeSummary;
					} else if (event.type === 'done') {
						const text = streamingText || (proposed ? `Suggested an edit: ${proposed}` : '');
						if (text) {
							messages = [...messages, { id: `local-a-${messages.length}`, role: 'assistant', content: text }];
						}
						streamingText = '';
						if (proposed) onPropose(proposed);
					} else if (event.type === 'error') {
						throw new Error(event.message || 'Chat failed. Please try again.');
					}
				}
			}
		} catch (e) {
			errorMsg = (e instanceof Error && e.message) || 'Chat failed. Please try again.';
			streamingText = '';
		} finally {
			sending = false;
		}
	}
</script>

<div class="flex flex-col gap-3">
	<div class="flex flex-col gap-2">
		{#each messages as m (m.id)}
			<div class="flex {m.role === 'user' ? 'justify-end' : 'justify-start'}">
				<div
					class="max-w-[85%] rounded-2xl px-3 py-2 text-sm break-words {m.role === 'user'
						? 'bg-primary text-primary-foreground'
						: 'bg-muted'}"
				>
					{m.content}
				</div>
			</div>
		{/each}
		{#if streamingText}
			<div class="flex justify-start">
				<div class="max-w-[85%] rounded-2xl bg-muted px-3 py-2 text-sm break-words">
					{streamingText}
				</div>
			</div>
		{/if}
		{#if messages.length === 0 && !streamingText}
			<p class="text-sm text-muted-foreground">
				Ask about substitutions, scaling, or technique — or ask to change the recipe.
			</p>
		{/if}
	</div>

	{#if errorMsg}
		<p class="text-sm text-destructive" role="alert">{errorMsg}</p>
	{/if}

	<form
		class="flex gap-2"
		onsubmit={(e) => {
			e.preventDefault();
			send();
		}}
	>
		<Input
			bind:value={input}
			maxlength={CHAT_MESSAGE_MAX}
			placeholder="e.g. how do I make this vegan?"
			aria-label="Message"
			disabled={sending}
		/>
		<Button type="submit" disabled={sending || input.trim() === ''} aria-label="Send">
			{#if sending}
				<Loader2 class="size-4 animate-spin" aria-hidden="true" />
			{:else}
				<Send class="size-4" aria-hidden="true" />
			{/if}
		</Button>
	</form>
</div>
