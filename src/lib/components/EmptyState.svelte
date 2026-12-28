<script>
	/** icon is a lucide component. children holds an optional button or link. */
	let { icon: Icon, title, text = '', children } = $props();
</script>

<div class="flex flex-col items-center px-6 py-12 text-center">
	<span
		class="bg-latte inline-flex size-20 items-center justify-center rounded-full"
		aria-hidden="true"
	>
		<Icon size={36} strokeWidth={1.5} />
	</span>
	<p class="font-display mt-4 text-xl font-bold">{title}</p>
	{#if text}<p class="text-muted mt-1 max-w-xs">{text}</p>{/if}
	{#if children}<div class="mt-5">{@render children()}</div>{/if}
</div>
