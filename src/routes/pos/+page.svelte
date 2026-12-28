<script>
	import { onMount } from 'svelte';
	import {
		ArrowLeft,
		Coffee,
		Minus,
		Plus,
		Search,
		SearchX,
		ShoppingBasket,
		Trash2
	} from 'lucide-svelte';
	import CategoryChips from '$lib/components/CategoryChips.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import Payment from '$lib/components/Payment.svelte';
	import Receipt from '$lib/components/Receipt.svelte';
	import { listCategories } from '$lib/services/categories.js';
	import { listProducts } from '$lib/services/products.js';
	import { keyboard } from '$lib/keyboard.svelte.js';
	import { cart, cartCount, session } from '$lib/session.svelte.js';
	import { hideToast, showToast } from '$lib/toast.svelte.js';
	import { categoryTones, productIcon } from '$lib/utils/look.js';
	import { formatMoney } from '$lib/utils/money.js';

	let products = $state([]);
	let tones = $state({});
	let loaded = $state(false);
	let error = $state('');
	let search = $state('');
	let category = $state('');

	let paying = $state(false);
	let finished = $state(null);
	let receipt = $state(null);

	const categories = $derived([...new Set(products.map((p) => p.category).filter(Boolean))]);
	const visible = $derived(
		products.filter(
			(p) =>
				(!category || p.category === category) &&
				p.name.toLowerCase().includes(search.trim().toLowerCase())
		)
	);
	const total = $derived(cart.items.reduce((sum, item) => sum + item.price * item.qty, 0));
	const count = $derived(cartCount());

	onMount(async () => {
		try {
			tones = categoryTones(await listCategories());
			products = await listProducts({ activeOnly: true });
			// Prices may have changed since the order was started.
			cart.items = cart.items.flatMap((item) => {
				const product = products.find((p) => p.id === item.id);
				return product ? [{ ...item, name: product.name, price: product.price }] : [];
			});
		} catch (e) {
			error = e.message;
		}
		loaded = true;
	});

	const inCart = (id) => cart.items.find((item) => item.id === id);

	function add(product) {
		hideToast();
		const item = inCart(product.id);
		if (item) item.qty += 1;
		else cart.items.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
	}

	function changeQty(item, by) {
		item.qty += by;
		if (item.qty < 1) cart.items = cart.items.filter((other) => other.id !== item.id);
	}

	function clearOrder() {
		const items = cart.items;
		cart.items = [];
		showToast('Order cleared', { label: 'Undo', run: () => (cart.items = items) });
	}

	function paid(sale) {
		paying = false;
		finished = sale;
		cart.items = [];
		cart.open = false;
	}
</script>

<div class="flex h-full">
	<section class="flex min-w-0 flex-1 flex-col {cart.open ? 'max-md:hidden' : ''}">
		<div class="space-y-3 p-4 pb-2">
			<div class="flex items-center gap-3">
				<h1 class="sr-only">POS</h1>
				<div class="relative flex-1">
					<Search size={18} class="text-muted absolute top-3.5 left-3" aria-hidden="true" />
					<input
						class="field pl-10"
						type="search"
						placeholder="Search products"
						aria-label="Search products"
						bind:value={search}
					/>
				</div>
			</div>
			{#if categories.length}
				<CategoryChips names={categories} {tones} bind:value={category} />
			{/if}
		</div>

		<div class="flex-1 overflow-y-auto p-4 pt-2">
			{#if error}
				<p class="text-danger" role="alert">{error}</p>
			{:else if loaded && !products.length}
				<EmptyState
					icon={Coffee}
					title="Your menu is empty"
					text={session.user.role === 'admin'
						? 'Add what you sell and it will show up here.'
						: 'Ask an admin to add products.'}
				>
					{#if session.user.role === 'admin'}
						<a href="/products" class="btn-primary">Add products</a>
					{/if}
				</EmptyState>
			{:else if loaded && !visible.length}
				<EmptyState icon={SearchX} title="Nothing found">
					<button
						type="button"
						class="btn"
						onclick={() => {
							search = '';
							category = '';
						}}>Show all products</button
					>
				</EmptyState>
			{/if}
			<div class="short:gap-2 grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-3">
				{#each visible as product (product.id)}
					{@const qty = inCart(product.id)?.qty}
					{@const Icon = productIcon(product.name, product.category)}
					<button
						type="button"
						onclick={() => add(product)}
						class="short:min-h-22 short:p-3 relative flex min-h-29 flex-col justify-between gap-2 rounded-xl p-3.5 text-left transition-transform active:scale-[0.97] {tones[
							product.category
						] ?? 'bg-white'} {qty ? 'ring-brand ring-3' : ''}"
					>
						<span class="leading-snug font-semibold break-words {qty ? 'pr-8' : ''}"
							>{product.name}</span
						>
						<span class="flex items-end justify-between">
							<span class="amount text-lg">{formatMoney(product.price)}</span>
							<Icon size={26} strokeWidth={1.5} class="opacity-70" aria-hidden="true" />
						</span>
						{#if qty}
							<span
								class="bg-brand absolute top-2.5 right-2.5 min-w-8 rounded-full px-2 py-1 text-center text-sm font-bold text-white"
								>{qty}</span
							>
						{/if}
					</button>
				{/each}
			</div>
		</div>

		{#if count && !keyboard.open}
			<div class="border-line border-t bg-white p-3 md:hidden">
				<button
					type="button"
					class="btn-primary min-h-13 w-full justify-between"
					onclick={() => (cart.open = true)}
				>
					<span>View order ({count})</span><span class="amount text-lg">{formatMoney(total)}</span>
				</button>
			</div>
		{/if}
	</section>

	<aside
		aria-label="Current order"
		class="border-line flex w-full flex-col bg-white md:w-72 md:border-l lg:w-88 {cart.open
			? ''
			: 'max-md:hidden'}"
	>
		<div class="short:min-h-12 flex min-h-16 items-center gap-1 px-4">
			<button
				type="button"
				class="btn-icon -ml-2 md:hidden"
				aria-label="Back to products"
				onclick={() => (cart.open = false)}><ArrowLeft size={22} /></button
			>
			<h2 class="text-xl font-bold">Order</h2>
			<div class="ml-auto">
				{#if count}
					<button
						type="button"
						class="text-danger -mr-2 min-h-11 px-2 text-sm font-semibold"
						onclick={clearOrder}>Clear</button
					>
				{/if}
			</div>
		</div>
		<ul class="divide-line flex-1 divide-y overflow-y-auto px-4">
			{#each cart.items as item (item.id)}
				<li class="py-3">
					<div class="flex justify-between gap-3">
						<span class="min-w-0 font-medium break-words">{item.name}</span>
						<span class="amount">{formatMoney(item.price * item.qty)}</span>
					</div>
					<div class="mt-1 flex items-center justify-between">
						<span class="text-muted text-sm">{formatMoney(item.price)} each</span>
						<div class="flex items-center">
							<button
								type="button"
								class="btn-icon bg-brand-soft text-brand"
								aria-label="Remove one {item.name}"
								onclick={() => changeQty(item, -1)}
							>
								{#if item.qty === 1}<Trash2 size={18} />{:else}<Minus size={18} />{/if}
							</button>
							<span class="min-w-10 text-center font-semibold">{item.qty}</span>
							<button
								type="button"
								class="btn-icon bg-brand-soft text-brand"
								aria-label="Add one {item.name}"
								onclick={() => changeQty(item, 1)}
							>
								<Plus size={18} />
							</button>
						</div>
					</div>
				</li>
			{:else}
				<li class="text-muted flex flex-col items-center gap-3 py-12 text-center">
					<ShoppingBasket size={36} strokeWidth={1.5} aria-hidden="true" />Tap a product to add it.
				</li>
			{/each}
		</ul>
		<div class="torn-top bg-brand-soft short:p-3 short:pt-5 p-4 pt-7">
			<div class="short:mb-1 mb-3 flex items-baseline justify-between">
				<span class="font-semibold">Total</span><span class="amount text-3xl"
					>{formatMoney(total)}</span
				>
			</div>
			<button
				type="button"
				class="btn-primary min-h-13 w-full text-lg"
				disabled={!count}
				onclick={() => (paying = true)}>Pay</button
			>
		</div>
	</aside>
</div>

{#if paying}
	<Payment {total} onpaid={paid} onclose={() => (paying = false)} />
{/if}

{#if finished}
	<Modal title="Sale saved" onclose={() => (finished = null)}>
		<div class="bg-mango-milk rounded-xl p-5 text-center">
			<p>
				{finished.payment_method === 'Cash' ? 'Change' : `Paid with ${finished.payment_method}`}
			</p>
			<p class="amount text-5xl">
				{formatMoney(
					finished.payment_method === 'Cash'
						? finished.cash_received - finished.total
						: finished.total
				)}
			</p>
		</div>
		{#if finished.payment_method === 'Cash'}
			<dl class="mt-4 space-y-1">
				<div class="flex justify-between">
					<dt>Total</dt>
					<dd>{formatMoney(finished.total)}</dd>
				</div>
				<div class="flex justify-between">
					<dt>Cash received</dt>
					<dd>{formatMoney(finished.cash_received)}</dd>
				</div>
			</dl>
		{/if}
		<div class="mt-5 grid grid-cols-2 gap-3">
			<button
				type="button"
				class="btn min-h-13"
				onclick={() => {
					receipt = finished;
					finished = null;
				}}>Receipt</button
			>
			<button
				type="button"
				data-autofocus
				class="btn-primary min-h-13"
				onclick={() => (finished = null)}>New order</button
			>
		</div>
	</Modal>
{/if}

{#if receipt}
	<Receipt sale={receipt} onclose={() => (receipt = null)} />
{/if}
