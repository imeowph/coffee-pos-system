<script>
	import { Delete } from 'lucide-svelte';
	import Modal from './Modal.svelte';
	import { PAYMENT_METHODS, createSale } from '$lib/services/sales.js';
	import { cart, session } from '$lib/session.svelte.js';
	import { formatMoney, parseMoney, quickCash, toAmount } from '$lib/utils/money.js';

	/** onpaid is called with the saved sale. */
	let { total, onpaid, onclose } = $props();

	const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'];

	let method = $state('Cash');
	let cashText = $state('');
	let error = $state('');
	let busy = $state(false);

	const cash = $derived(cashText ? parseMoney(cashText) : 0);
	const enough = $derived(method !== 'Cash' || (cash !== null && cash >= total));

	/** Tapping the keypad leaves the cursor in the amount, so a real keyboard keeps working. */
	const keepFocus = (event) => event.preventDefault();

	async function pay(event) {
		event.preventDefault();
		if (busy || !enough) return;
		busy = true;
		error = '';
		try {
			const sale = await createSale({
				items: $state.snapshot(cart.items),
				cashier: session.user.username,
				paymentMethod: method,
				cashReceived: cash
			});
			onpaid(sale);
		} catch (e) {
			error = e.message;
			busy = false;
		}
	}
</script>

<Modal title="Payment" wide {onclose}>
	<form onsubmit={pay} class="compact:gap-y-2 grid gap-x-6 gap-y-3 sm:grid-cols-2">
		<div class="space-y-3">
			<div class="flex items-baseline justify-between sm:block">
				<p>Total</p>
				<p class="amount text-4xl">{formatMoney(total)}</p>
			</div>
			<div class="grid grid-cols-2 gap-2" role="group" aria-label="Payment method">
				{#each PAYMENT_METHODS as name (name)}
					<button
						type="button"
						aria-pressed={method === name}
						onclick={() => (method = name)}
						class="compact:min-h-11 min-h-12 rounded-lg border font-semibold {method === name
							? 'border-brand bg-brand text-white'
							: 'border-line'}">{name}</button
					>
				{/each}
			</div>
		</div>

		{#if method === 'Cash'}
			<div class="space-y-2 sm:row-span-2">
				<label
					class="border-line focus-within:border-brand short:min-h-11 flex min-h-13 items-center justify-between gap-3 rounded-lg border px-3"
				>
					<span class="shrink-0 text-sm font-medium">Cash received</span>
					<!-- inputmode none: the keypad below replaces the phone keyboard, a real one still works. -->
					<input
						data-autofocus
						class="amount placeholder:text-muted w-full min-w-0 border-0 bg-transparent p-0 text-right text-2xl focus:ring-0"
						inputmode="none"
						autocomplete="off"
						placeholder="0"
						bind:value={cashText}
					/>
				</label>
				<div class="grid grid-cols-3 gap-1.5">
					{#each quickCash(total) as amount (amount)}
						<button
							type="button"
							class="bg-mango-milk compact:min-h-9 min-h-11 rounded-md font-semibold active:scale-[0.97]"
							onmousedown={keepFocus}
							onclick={() => (cashText = toAmount(amount).replace('.00', ''))}
						>
							{amount === total ? 'Exact' : formatMoney(amount).replace('.00', '')}
						</button>
					{/each}
				</div>
				<div class="grid grid-cols-3 gap-1.5">
					{#each KEYS as key (key)}
						<button
							type="button"
							class="bg-canvas font-display compact:min-h-10 short:min-h-9 active:bg-brand-soft min-h-12 rounded-md text-xl font-semibold"
							onmousedown={keepFocus}
							onclick={() => (cashText += key)}>{key}</button
						>
					{/each}
					<button
						type="button"
						class="bg-canvas compact:min-h-10 short:min-h-9 active:bg-brand-soft flex min-h-12 items-center justify-center rounded-md"
						aria-label="Erase last digit"
						onmousedown={keepFocus}
						onclick={() => (cashText = cashText.slice(0, -1))}><Delete size={24} /></button
					>
				</div>
			</div>
		{:else}
			<p class="bg-canvas rounded-lg p-4 sm:row-span-2">
				Check that the {formatMoney(total)} arrived in {method} before you complete the sale.
			</p>
		{/if}

		<div class="sticky bottom-0 space-y-2 bg-white pt-1 pb-1 sm:self-end">
			{#if method === 'Cash'}
				<div class="flex items-baseline justify-between" aria-live="polite">
					{#if enough}
						<span>Change</span>
						<span class="amount text-2xl">{formatMoney(cash - total)}</span>
					{:else if cash === null}
						<span class="text-danger">Not a valid amount</span>
					{:else}
						<span class="text-muted">Still needed</span>
						<span class="amount text-muted text-2xl">{formatMoney(total - cash)}</span>
					{/if}
				</div>
			{/if}
			{#if error}<p class="text-danger" role="alert">{error}</p>{/if}
			<button class="btn-primary min-h-13 w-full text-lg" disabled={!enough || busy}
				>Complete sale</button
			>
		</div>
	</form>
</Modal>
