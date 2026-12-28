<script>
	import { X } from 'lucide-svelte';

	let { title, onclose, wide = false, children } = $props();
	let dialog;

	$effect(() => {
		dialog.showModal();
		dialog.querySelector('[data-autofocus]')?.focus();
	});
</script>

<dialog
	bind:this={dialog}
	{onclose}
	aria-label={title}
	class="text-ink backdrop:bg-brand-dark/60 compact:max-h-[97dvh] m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white p-0 pb-[env(safe-area-inset-bottom)] sm:m-auto sm:rounded-3xl {wide
		? 'sm:max-w-2xl'
		: 'sm:max-w-md'}"
>
	<div class="compact:pt-1 flex items-center justify-between pt-3 pr-3 pl-5">
		<h2 class="text-xl font-bold">{title}</h2>
		<button type="button" class="btn-icon" aria-label="Close" onclick={() => dialog.close()}>
			<X size={20} />
		</button>
	</div>
	<div class="compact:pt-1 compact:pb-3 p-5 pt-3">{@render children()}</div>
</dialog>
