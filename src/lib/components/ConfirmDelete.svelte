<script>
	import Modal from './Modal.svelte';

	let { title, message, onconfirm, onclose } = $props();
	let error = $state('');
	let busy = $state(false);

	async function confirm() {
		busy = true;
		error = '';
		try {
			await onconfirm();
		} catch (e) {
			error = e.message;
			busy = false;
		}
	}
</script>

<Modal {title} {onclose}>
	<p>{message}</p>
	{#if error}<p class="text-danger mt-3" role="alert">{error}</p>{/if}
	<div class="mt-5 grid grid-cols-2 gap-3">
		<button type="button" class="btn" onclick={onclose}>Cancel</button>
		<button type="button" class="btn-danger" disabled={busy} onclick={confirm}>Delete</button>
	</div>
</Modal>
