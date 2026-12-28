<script>
	import { keyboard } from '$lib/keyboard.svelte.js';
	import { hideToast, toast } from '$lib/toast.svelte.js';
</script>

<div
	role="status"
	class="pointer-events-none fixed inset-x-4 z-30 flex justify-center {keyboard.open
		? 'bottom-2'
		: 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6'}"
>
	{#if toast.message}
		<div
			class="toast bg-ink pointer-events-auto flex min-h-12 items-center gap-2 rounded-lg px-4 text-white"
		>
			{toast.message}
			{#if toast.action}
				<button
					type="button"
					class="text-mango -mr-2 min-h-12 px-3 font-bold"
					onclick={() => {
						toast.action.run();
						hideToast();
					}}>{toast.action.label}</button
				>
			{/if}
		</div>
	{/if}
</div>

<style>
	.toast {
		animation: sheet-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
</style>
