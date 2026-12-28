<script>
	import { onMount } from 'svelte';
	import { Coffee, Pencil, Plus, SearchX } from 'lucide-svelte';
	import CategoryChips from '$lib/components/CategoryChips.svelte';
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import MenuFile from '$lib/components/MenuFile.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import ProductBadge from '$lib/components/ProductBadge.svelte';
	import ProductTabs from '$lib/components/ProductTabs.svelte';
	import Toggle from '$lib/components/Toggle.svelte';
	import { listCategories } from '$lib/services/categories.js';
	import {
		deleteProduct,
		listProducts,
		saveProduct,
		setProductActive
	} from '$lib/services/products.js';
	import { getSettings } from '$lib/services/settings.js';
	import { showToast } from '$lib/toast.svelte.js';
	import { categoryTones } from '$lib/utils/look.js';
	import { formatMoney, parseMoney, toAmount } from '$lib/utils/money.js';

	let products = $state([]);
	let categories = $state([]);
	let loaded = $state(false);
	let error = $state('');
	let search = $state('');
	let category = $state('');
	let form = $state(null);
	let formError = $state('');
	let added = $state('');
	let nameInput = $state();
	let busy = $state(false);
	let deleting = $state(null);
	let lastCategory = $state('');
	let isMain = $state(true);

	const tones = $derived(categoryTones(categories));
	const visible = $derived(
		products.filter(
			(p) =>
				(!category || p.category === category) &&
				`${p.name} ${p.category}`.toLowerCase().includes(search.trim().toLowerCase())
		)
	);

	async function load() {
		try {
			isMain = (await getSettings()).isMain;
			products = await listProducts();
			categories = await listCategories();
		} catch (e) {
			error = e.message;
		}
		loaded = true;
	}
	onMount(load);

	async function attempt(action) {
		busy = true;
		error = '';
		try {
			await action();
		} catch (e) {
			error = e.message;
		} finally {
			busy = false;
		}
	}

	const toggleActive = (product, active) =>
		attempt(async () => {
			await setProductActive(product.id, active);
			await load();
		});

	/** The one being looked at, the only one, or the one used last, so it does not have to be picked every time. */
	function defaultCategory() {
		if (category) return category;
		if (categories.length === 1) return categories[0].name;
		return categories.some((c) => c.name === lastCategory) ? lastCategory : '';
	}

	function edit(product) {
		formError = '';
		added = '';
		form = product
			? { ...product, price: toAmount(product.price), active: product.active === 1 }
			: { name: '', category: defaultCategory(), price: '', active: true };
	}

	async function save(event) {
		event.preventDefault();
		const another = event.submitter?.value === 'another';
		busy = true;
		formError = '';
		added = '';
		try {
			const chosen = (form.newCategory ?? form.category).trim();
			if (form.newCategory !== undefined && !chosen) throw new Error('Enter a category name.');
			await saveProduct({ ...form, category: chosen, price: parseMoney(form.price) });
			const { name } = form;
			await load();
			// The list may already have this category with other capital letters.
			lastCategory =
				categories.find((c) => c.name.toLowerCase() === chosen.toLowerCase())?.name ?? '';
			if (another) {
				edit();
				added = `${name} added.`;
				nameInput.focus();
			} else {
				form = null;
				showToast(`${name} saved`);
			}
		} catch (e) {
			formError = e.message;
		} finally {
			busy = false;
		}
	}
</script>

<div class="mx-auto max-w-4xl p-4 md:p-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h1 class="text-3xl font-extrabold tracking-tight">Products</h1>
		{#if isMain}
			<button type="button" class="btn-primary" onclick={() => edit()}
				><Plus size={18} />Add product</button
			>
		{/if}
	</div>
	{#if !isMain}
		<p class="text-muted mt-2 text-sm">
			Products are changed on the main device. Export them there, then import the file here.
		</p>
	{/if}
	<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
		{#if isMain}<ProductTabs />{/if}
		<MenuFile onimported={load} />
	</div>

	{#if error}<p class="text-danger mt-4" role="alert">{error}</p>{/if}
	{#if products.length}
		<input
			class="field mt-4"
			type="search"
			placeholder="Search products"
			aria-label="Search products"
			bind:value={search}
		/>
		{#if categories.length > 1}
			<div class="mt-3">
				<CategoryChips names={categories.map((c) => c.name)} {tones} bind:value={category} />
			</div>
		{/if}
	{/if}

	{#if visible.length}
		<div class="text-muted mt-3 flex justify-between px-1 text-sm {isMain ? 'pr-18' : ''}">
			<p>{visible.length} {visible.length === 1 ? 'product' : 'products'}</p>
			{#if isMain}<p aria-hidden="true">In POS</p>{/if}
		</div>
	{/if}
	<ul class="panel divide-line divide-y {visible.length ? 'mt-2' : 'mt-4'}">
		{#each visible as product (product.id)}
			<li class="flex items-center gap-3 py-2.5 pr-2 pl-3">
				<div class="max-[359px]:hidden">
					<ProductBadge
						name={product.name}
						category={product.category}
						tone={tones[product.category]}
					/>
				</div>
				<div
					class="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4 {product.active
						? ''
						: 'opacity-60'}"
				>
					<div class="min-w-0">
						<p class="leading-snug font-semibold break-words">{product.name}</p>
						<p class="text-muted text-sm">
							{product.category || 'No category'}{product.active ? '' : ' · Hidden from POS'}
						</p>
					</div>
					<p class="amount">{formatMoney(product.price)}</p>
				</div>
				{#if isMain}
					<Toggle
						label="Show {product.name} in POS"
						hideLabel
						checked={product.active === 1}
						disabled={busy}
						onchange={(e) => toggleActive(product, e.currentTarget.checked)}
					/>
					<button
						type="button"
						class="btn-icon"
						aria-label="Edit {product.name}"
						onclick={() => edit(product)}><Pencil size={18} /></button
					>
				{/if}
			</li>
		{:else}
			{#if loaded}
				<li>
					{#if products.length}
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
					{:else}
						<EmptyState
							icon={Coffee}
							title="No products yet"
							text={isMain
								? 'Start with your best sellers, or import a product file.'
								: 'Import the product list from the main device.'}
						/>
					{/if}
				</li>
			{/if}
		{/each}
	</ul>
</div>

{#if form}
	<Modal title={form.id ? 'Edit product' : 'Add product'} onclose={() => (form = null)}>
		<form class="space-y-4" onsubmit={save}>
			<label class="block">
				<span class="text-sm font-medium">Name</span>
				<input
					data-autofocus
					class="field mt-1"
					autocomplete="off"
					bind:this={nameInput}
					bind:value={form.name}
					required
				/>
			</label>
			{#if form.newCategory === undefined}
				<div>
					<label class="block">
						<span class="text-sm font-medium">Category</span>
						<select class="field mt-1" bind:value={form.category}>
							<option value="">No category</option>
							{#each categories as { id, name } (id)}<option value={name}>{name}</option>{/each}
						</select>
					</label>
					<button
						type="button"
						class="text-brand inline-flex min-h-11 items-center gap-1 text-sm font-semibold"
						onclick={() => (form.newCategory = '')}><Plus size={16} />New category</button
					>
				</div>
			{:else}
				<div>
					<label class="block">
						<span class="text-sm font-medium">New category</span>
						<input
							class="field mt-1"
							autocomplete="off"
							placeholder="Coffee, Pastry…"
							bind:value={form.newCategory}
						/>
					</label>
					<button
						type="button"
						class="text-brand min-h-11 text-sm font-semibold"
						onclick={() => (form.newCategory = undefined)}>Choose from the list</button
					>
				</div>
			{/if}
			<label class="block">
				<span class="text-sm font-medium">Price (₱)</span>
				<input class="field mt-1" inputmode="decimal" bind:value={form.price} required />
			</label>
			<Toggle label="Show in POS" bind:checked={form.active} />
			{#if formError}<p class="text-danger" role="alert">{formError}</p>{/if}
			{#if added}<p class="text-brand font-semibold" role="status">{added}</p>{/if}
			<div class="grid gap-2">
				<button class="btn-primary w-full" disabled={busy}>Save</button>
				{#if form.id}
					<button
						type="button"
						class="text-danger min-h-11 font-semibold"
						onclick={() => {
							deleting = products.find((p) => p.id === form.id);
							form = null;
						}}>Delete product</button
					>
				{:else}
					<button class="btn w-full" value="another" disabled={busy}>Save and add another</button>
				{/if}
			</div>
		</form>
	</Modal>
{/if}

{#if deleting}
	<ConfirmDelete
		title="Delete product"
		message="Delete {deleting.name}? Past sales will still show it."
		onclose={() => (deleting = null)}
		onconfirm={async () => {
			await deleteProduct(deleting.id);
			deleting = null;
			await load();
		}}
	/>
{/if}
