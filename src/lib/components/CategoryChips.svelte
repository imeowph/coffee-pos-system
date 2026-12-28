<script>
	/** names: category names. tones: name -> background class. An empty value means all. */
	let { names, tones, value = $bindable('') } = $props();
</script>

<div
	class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
	role="group"
	aria-label="Filter by category"
>
	{#each ['', ...names] as name (name)}
		<button
			type="button"
			aria-pressed={value === name}
			onclick={() => (value = name)}
			class="min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold {value === name
				? 'bg-brand text-white'
				: (tones[name] ?? 'bg-white')}">{name || 'All'}</button
		>
	{/each}
</div>
