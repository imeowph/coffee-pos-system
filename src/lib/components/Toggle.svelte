<script>
	/** An on/off switch. With hideLabel, the label is only read by screen readers. */
	let { label, checked = $bindable(), hideLabel = false, disabled = false, onchange } = $props();
</script>

<label class="flex min-h-11 items-center justify-between gap-3 {hideLabel ? 'w-fit' : ''}">
	<span class={hideLabel ? 'sr-only' : 'font-medium'}>{label}</span>
	<span class="relative inline-flex h-7 w-12 shrink-0">
		<input
			type="checkbox"
			role="switch"
			class="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
			bind:checked
			{disabled}
			{onchange}
		/>
		<span
			class="peer-checked:bg-brand peer-focus-visible:outline-brand bg-switch-off absolute inset-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"
		></span>
		<span
			class="absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5"
		></span>
	</span>
</label>
