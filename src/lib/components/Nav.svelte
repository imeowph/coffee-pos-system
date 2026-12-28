<script>
	import { page } from '$app/state';
	import { ChartColumn, Coffee, LogOut, Settings, ShoppingCart, Users } from 'lucide-svelte';
	import Modal from './Modal.svelte';
	import { canOpen, cart, cartCount, session, signOut } from '$lib/session.svelte.js';

	const links = [
		{ href: '/pos', label: 'POS', icon: ShoppingCart },
		{ href: '/sales', label: 'Sales', icon: ChartColumn },
		{ href: '/products', label: 'Products', icon: Coffee },
		{ href: '/users', label: 'Users', icon: Users },
		{ href: '/settings', label: 'Settings', icon: Settings }
	];
	let leaving = $state(false);

	const visible = $derived(links.filter((link) => canOpen(session.user, link.href)));
	const item =
		'group flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-semibold md:w-full md:flex-none md:gap-1 md:py-2.5 short:md:gap-0 short:md:py-0';
	const pill = 'flex h-8 w-12 max-w-full items-center justify-center rounded-full';
</script>

<nav
	aria-label="Main"
	class="border-line md:bg-brand-dark short:md:w-22 short:md:gap-0 short:md:p-1.5 z-20 flex shrink-0 gap-0.5 border-t bg-white p-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:order-first md:w-26 md:flex-col md:gap-1 md:overflow-y-auto md:border-t-0 md:p-2.5"
>
	<img src="/icon.svg" alt="" class="short:md:hidden mx-auto my-3 hidden size-12 md:block" />
	{#each visible as { href, label, icon: Icon } (href)}
		{@const current = page.url.pathname.startsWith(href)}
		<a
			{href}
			aria-current={current ? 'page' : undefined}
			onclick={() => (cart.open = false)}
			class="{item} {current ? 'text-brand md:text-white' : 'text-muted md:text-white/75'}"
		>
			<span class="relative {pill} {current ? 'bg-brand-soft md:bg-mango md:text-ink' : ''}">
				<Icon size={22} aria-hidden="true" />
				{#if href === '/pos' && !current && cartCount()}
					<span
						class="bg-mango text-ink absolute top-0 right-1 min-w-5 rounded-full px-1 text-center text-xs font-bold"
						>{cartCount()}<span class="sr-only"> in the current order</span></span
					>
				{/if}
			</span>
			{label}
		</a>
	{/each}
	<button
		type="button"
		class="{item} text-muted md:mt-auto md:text-white/75"
		onclick={() => (leaving = true)}
	>
		<span class={pill}><LogOut size={22} aria-hidden="true" /></span>
		<span>Sign out</span>
	</button>
</nav>

{#if leaving}
	<Modal title="Sign out" onclose={() => (leaving = false)}>
		<p>
			You are signed in as <strong>{session.user.username}</strong>.
			{#if cartCount()}
				The current order has {cartCount()}
				{cartCount() === 1 ? 'item' : 'items'} and will be cleared.
			{/if}
		</p>
		<div class="mt-5 grid grid-cols-2 gap-3">
			<button type="button" class="btn" onclick={() => (leaving = false)}>Stay</button>
			<button type="button" class="btn-primary" onclick={signOut}>Sign out</button>
		</div>
	</Modal>
{/if}
