<script>
	import '../app.css';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { listenForBack } from '$lib/back.js';
	import Nav from '$lib/components/Nav.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { keyboard, watchKeyboard } from '$lib/keyboard.svelte.js';
	import { finishOpening } from '$lib/opening.js';
	import { canOpen, cart, session, startSession } from '$lib/session.svelte.js';

	let { children } = $props();
	let error = $state('');

	onMount(async () => {
		listenForBack();
		await start();
		finishOpening();
	});

	onMount(watchKeyboard);

	async function start() {
		error = '';
		try {
			await startSession();
		} catch (e) {
			console.error(e);
			error = e?.message ?? String(e);
		}
	}

	/** Back closes what is on top first, then returns to POS. */
	function goBack(event) {
		const dialog = document.querySelector('dialog[open]');
		if (dialog) dialog.close();
		else if (session.user && !path.startsWith('/pos')) goto('/pos');
		else if (cart.open) cart.open = false;
		else return;
		event.preventDefault();
	}

	const path = $derived(page.url.pathname);
	const redirect = $derived.by(() => {
		if (!session.ready) return null;
		if (!session.user) return path === '/login' ? null : '/login';
		return path !== '/login' && path !== '/' && canOpen(session.user, path) ? null : '/pos';
	});

	$effect(() => {
		if (redirect) goto(redirect, { replaceState: true });
	});
</script>

<svelte:window onappback={goBack} />

{#if error}
	<main class="mx-auto max-w-md p-6">
		<h1 class="text-xl font-semibold">The database could not be opened</h1>
		<p class="mt-2" role="alert">{error}</p>
		<button type="button" class="btn-primary mt-4" onclick={start}>Try again</button>
	</main>
{:else if !session.ready || redirect}
	<p class="text-muted p-6">Loading…</p>
{:else if session.user}
	<div class="flex h-dvh flex-col md:flex-row">
		<main class="min-h-0 min-w-0 flex-1 overflow-y-auto pt-[env(safe-area-inset-top)]">
			{@render children()}
		</main>
		<!-- On phones the menu makes room while the keyboard is open. -->
		<div class="contents {keyboard.open ? 'max-md:hidden' : ''}"><Nav /></div>
		<Toast />
	</div>
{:else}
	{@render children()}
{/if}
