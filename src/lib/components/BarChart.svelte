<script>
	import { formatMoney } from '$lib/utils/money.js';

	/** data: [{ label, value }], values in centavos */
	let { data, label } = $props();
	let active = $state(null);

	const compact = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 });

	/** Rounds up to an axis maximum whose half is also a tidy number. */
	function niceMax(value) {
		if (value <= 0) return 10000;
		const power = 10 ** Math.floor(Math.log10(value));
		return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].find((step) => step * power >= value) * power;
	}

	const max = $derived(niceMax(Math.max(...data.map((d) => d.value))));
	const every = $derived(Math.ceil(data.length / 6));
	const shown = $derived(active === null ? null : data[active]);
	const center = (index) => ((index + 0.5) / data.length) * 100;
</script>

<figure aria-label={label}>
	<div class="grid grid-cols-[auto_1fr] gap-x-2">
		<div
			class="text-muted flex h-44 flex-col justify-between text-right text-xs lg:h-72"
			aria-hidden="true"
		>
			{#each [1, 0.5, 0] as part (part)}
				<span class="-my-2 leading-4">₱{compact.format((max * part) / 100)}</span>
			{/each}
		</div>
		<div class="relative h-44 lg:h-72">
			{#each [0, 50, 100] as top (top)}
				<div class="border-line absolute inset-x-0 border-t" style="top: {top}%"></div>
			{/each}
			<div class="absolute inset-0 flex" role="list" onmouseleave={() => (active = null)}>
				{#each data as bar, index (index)}
					<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
					<div
						role="listitem"
						tabindex="0"
						aria-label="{bar.label}: {formatMoney(bar.value)}"
						class="flex h-full min-w-0 flex-1 items-end justify-center px-px"
						onmouseenter={() => (active = index)}
						onfocus={() => (active = index)}
						onblur={() => (active = null)}
						onclick={() => (active = index)}
						onkeydown={() => {}}
					>
						<div
							class="w-full max-w-7 rounded-t-sm {active === index ? 'bg-brand-dark' : 'bg-brand'}"
							style="height: {(bar.value / max) * 100}%; min-height: {bar.value ? 2 : 0}px"
						></div>
					</div>
				{/each}
			</div>
			{#if shown}
				<div
					class="bg-ink pointer-events-none absolute -top-2 z-10 -translate-x-1/2 rounded-md px-2.5 py-1.5 text-center text-xs whitespace-nowrap text-white"
					style="left: clamp(3rem, {center(active)}%, calc(100% - 3rem))"
				>
					<div class="font-semibold">{formatMoney(shown.value)}</div>
					<div class="opacity-80">{shown.label}</div>
				</div>
			{/if}
		</div>
		<div class="text-muted relative col-start-2 mt-2 h-4 text-xs" aria-hidden="true">
			{#each data as bar, index (index)}
				{#if index % every === 0}
					<span
						class="absolute -translate-x-1/2 whitespace-nowrap"
						style="left: clamp(1.25rem, {center(index)}%, calc(100% - 1.25rem))">{bar.label}</span
					>
				{/if}
			{/each}
		</div>
	</div>
</figure>
