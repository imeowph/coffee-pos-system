<script>
	import { onMount } from 'svelte';
	import { Pencil, Plus, Tags } from 'lucide-svelte';
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import MenuFile from '$lib/components/MenuFile.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import ProductBadge from '$lib/components/ProductBadge.svelte';
	import ProductTabs from '$lib/components/ProductTabs.svelte';
	import { deleteCategory, listCategories, saveCategory } from '$lib/services/categories.js';
	import { categoryTones } from '$lib/utils/look.js';

	let categories = $state([]);
	let loaded = $state(false);
	let error = $state('');
	let form = $state(null);
	let formError = $state('');
	let busy = $state(false);
	let deleting = $state(null);

	const tones = $derived(categoryTones(categories));
	const countLabel = (count) => (count === 1 ? '1 product' : `${count} products`);

	async function load() {
		try {
			categories = await listCategories();
			error = '';
		} catch (e) {
			error = e.message;
		}
		loaded = true;
	}
	onMount(load);

	function edit(category) {
		formError = '';
		form = category ? { id: category.id, name: category.name } : { name: '' };
	}

	async function save(event) {
		event.preventDefault();
		busy = true;
		formError = '';
		try {
			await saveCategory(form);
			form = null;
			await load();
		} catch (e) {
			formError = e.message;
		} finally {
			busy = false;
		}
	}
</script>

<div class="mx-auto max-w-4xl p-4 md:p-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h1 class="text-3xl font-extrabold tracking-tight">Categories</h1>
		<button type="button" class="btn-primary" onclick={() => edit()}
			><Plus size={18} />Add category</button
		>
	</div>
	<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
		<ProductTabs />
		<MenuFile onimported={load} />
	</div>
	{#if error}<p class="text-danger mt-4" role="alert">{error}</p>{/if}

	<ul class="panel divide-line mt-4 divide-y">
		{#each categories as category (category.id)}
			<li class="flex items-center gap-3 py-2.5 pr-2 pl-3">
				<ProductBadge name={category.name} tone={tones[category.name]} />
				<div class="min-w-0 flex-1">
					<p class="font-semibold break-words">{category.name}</p>
					<p class="text-muted text-sm">{countLabel(category.product_count)}</p>
				</div>
				<button
					type="button"
					class="btn-icon"
					aria-label="Edit {category.name}"
					onclick={() => edit(category)}><Pencil size={18} /></button
				>
			</li>
		{:else}
			{#if loaded}
				<li>
					<EmptyState
						icon={Tags}
						title="No categories yet"
						text="Group your menu, like Coffee or Pastry. Each one gets its own color in POS."
					/>
				</li>
			{/if}
		{/each}
	</ul>
</div>

{#if form}
	<Modal title={form.id ? 'Edit category' : 'Add category'} onclose={() => (form = null)}>
		<form class="space-y-4" onsubmit={save}>
			<label class="block">
				<span class="text-sm font-medium">Name</span>
				<input
					data-autofocus
					class="field mt-1"
					autocomplete="off"
					bind:value={form.name}
					required
				/>
			</label>
			{#if formError}<p class="text-danger" role="alert">{formError}</p>{/if}
			<div class="grid gap-2">
				<button class="btn-primary w-full" disabled={busy}>Save</button>
				{#if form.id}
					<button
						type="button"
						class="text-danger min-h-11 font-semibold"
						onclick={() => {
							deleting = categories.find((c) => c.id === form.id);
							form = null;
						}}>Delete category</button
					>
				{/if}
			</div>
		</form>
	</Modal>
{/if}

{#if deleting}
	<ConfirmDelete
		title="Delete category"
		message={deleting.product_count
			? `Delete ${deleting.name}? Its ${countLabel(deleting.product_count)} will be kept, with no category.`
			: `Delete ${deleting.name}?`}
		onclose={() => (deleting = null)}
		onconfirm={async () => {
			await deleteCategory(deleting.id);
			deleting = null;
			await load();
		}}
	/>
{/if}
