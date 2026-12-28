<script>
	import { onMount } from 'svelte';
	import { Download, Upload } from 'lucide-svelte';
	import Modal from './Modal.svelte';
	import Toggle from './Toggle.svelte';
	import { listCategories } from '$lib/services/categories.js';
	import {
		compareMenu,
		csvToMenu,
		importMenu,
		listProducts,
		menuToCsv
	} from '$lib/services/products.js';
	import { getSettings } from '$lib/services/settings.js';
	import { toDateInput } from '$lib/utils/dates.js';
	import { saveTextFile } from '$lib/utils/files.js';

	/** Import and export of the menu: products with their categories. */
	let { onimported } = $props();

	let isMain = $state(true);
	let busy = $state(false);
	let notice = $state('');
	let error = $state('');
	let incoming = $state.raw(null);
	let changes = $state.raw(null);
	let removeMissing = $state(false);
	let fileInput;

	onMount(() => attempt(async () => (isMain = (await getSettings()).isMain)));

	const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;
	const describe = ({ products, categories }) =>
		count(products.length, 'product', 'products') +
		(categories.length ? ` and ${count(categories.length, 'category', 'categories')}` : '');

	async function attempt(action) {
		busy = true;
		error = '';
		notice = '';
		try {
			await action();
		} catch (e) {
			error = e.message;
		} finally {
			busy = false;
		}
	}

	const exportMenu = () =>
		attempt(async () => {
			const menu = { products: await listProducts(), categories: await listCategories() };
			if (!menu.products.length && !menu.categories.length) {
				throw new Error('There is nothing to export yet. Add a product first.');
			}
			const name = `ward-cafe-products-${toDateInput(new Date())}.csv`;
			if (await saveTextFile(name, menuToCsv(menu))) notice = `Exported ${describe(menu)}.`;
		});

	const readFile = (event) =>
		attempt(async () => {
			const file = event.currentTarget.files[0];
			if (!file) return;
			const text = await file.text();
			fileInput.value = '';
			const menu = csvToMenu(text);
			changes = await compareMenu(menu);
			// Other devices are a copy of the main one, so there the file always wins.
			removeMissing = !isMain;
			incoming = menu;
		});

	const applyImport = () =>
		attempt(async () => {
			const menu = incoming;
			incoming = null;
			await importMenu(menu, { removeMissing });
			await onimported();
			notice = `Imported ${describe(menu)}.`;
		});
</script>

<div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
	<button type="button" class="btn" disabled={busy} onclick={() => fileInput.click()}
		><Upload size={18} />Import</button
	>
	<button type="button" class="btn" disabled={busy} onclick={exportMenu}
		><Download size={18} />Export</button
	>
	<input
		bind:this={fileInput}
		type="file"
		class="hidden"
		aria-label="Product file"
		onchange={readFile}
	/>
</div>
{#if notice}
	<p class="bg-brand-soft text-brand w-full rounded-lg px-4 py-3" role="status">{notice}</p>
{/if}
{#if error}<p class="text-danger w-full" role="alert">{error}</p>{/if}

{#if incoming}
	<Modal title={isMain ? 'Import menu' : 'Replace menu'} onclose={() => (incoming = null)}>
		<p>The file has {describe(incoming)}.</p>
		<dl class="bg-canvas mt-4 space-y-2 rounded-lg p-4">
			{#each [['New products', changes.added], ['Products to update', changes.updated], ['Already the same', changes.same]] as [label, number] (label)}
				<div class="flex justify-between gap-3">
					<dt>{label}</dt>
					<dd class="font-semibold">{number}</dd>
				</div>
			{/each}
			{#if !isMain}
				<div class="flex justify-between gap-3">
					<dt>Not in the file, will be removed</dt>
					<dd class="font-semibold">{changes.missing}</dd>
				</div>
			{/if}
		</dl>
		{#if isMain && changes.missing}
			<div class="mt-3">
				<Toggle
					label="Remove the {count(changes.missing, 'product', 'products')} not in this file"
					bind:checked={removeMissing}
				/>
			</div>
		{/if}
		<p class="text-muted mt-3 text-sm">
			Past sales are not affected.{removeMissing && changes.missing
				? ' Removed products cannot be brought back.'
				: ''}
		</p>
		<div class="mt-5 grid grid-cols-2 gap-3">
			<button type="button" class="btn" onclick={() => (incoming = null)}>Cancel</button>
			<button type="button" class="btn-primary" disabled={busy} onclick={applyImport}
				>{isMain ? 'Import' : 'Replace'}</button
			>
		</div>
	</Modal>
{/if}
