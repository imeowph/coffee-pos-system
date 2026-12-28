<script>
	import { onMount } from 'svelte';
	import Modal from './Modal.svelte';
	import { buildReceipt, printer } from '$lib/services/receipt.js';
	import { getSettings } from '$lib/services/settings.js';

	let { sale, onclose } = $props();
	let text = $state('');
	let error = $state('');

	onMount(async () => {
		try {
			text = buildReceipt(sale, await getSettings());
		} catch (e) {
			error = e.message;
		}
	});

	async function print() {
		error = '';
		try {
			await printer.print(text);
		} catch (e) {
			error = e.message;
		}
	}
</script>

<Modal title="Receipt" {onclose}>
	<div class="bg-brand-soft rounded-xl p-4">
		<pre
			class="torn-paper mx-auto w-fit max-w-full overflow-x-auto bg-white px-4 py-6 text-[13px]">{text}</pre>
	</div>
	{#if error}<p class="text-danger mt-3" role="alert">{error}</p>{/if}
	{#if printer}
		<button type="button" class="btn-primary mt-4 w-full" onclick={print}>Print</button>
	{/if}
</Modal>
