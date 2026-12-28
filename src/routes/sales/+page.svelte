<script>
	import { onMount } from 'svelte';
	import {
		ChevronDown,
		ChevronLeft,
		ChevronRight,
		Download,
		ReceiptText,
		TrendingDown,
		TrendingUp,
		Upload
	} from 'lucide-svelte';
	import BarChart from '$lib/components/BarChart.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import Receipt from '$lib/components/Receipt.svelte';
	import {
		cancelSale,
		csvToSales,
		importSales,
		listSales,
		salesToCsv,
		summarize
	} from '$lib/services/sales.js';
	import { getSettings } from '$lib/services/settings.js';
	import { session } from '$lib/session.svelte.js';
	import { showToast } from '$lib/toast.svelte.js';
	import {
		addDays,
		bucketSales,
		dateRange,
		previousRange,
		startOfWeek,
		toDateInput
	} from '$lib/utils/dates.js';
	import { saveTextFile } from '$lib/utils/files.js';
	import { formatMoney } from '$lib/utils/money.js';

	const PAGE = 50;
	const MODES = [
		['today', 'Today'],
		['date', 'Specific day'],
		['week', 'Week'],
		['range', 'Range']
	];

	// Cashiers see only their own sales, and only for today.
	const isAdmin = session.user.role === 'admin';
	const today = toDateInput(new Date());
	let mode = $state('today');
	let day = $state(today);
	let rangeFrom = $state(toDateInput(addDays(new Date(), -29)));
	let rangeTo = $state(today);

	let result = $state.raw(null);
	let error = $state('');
	let notice = $state('');
	let busy = $state(false);
	let limit = $state(PAGE);
	let isMain = $state(false);
	let chosenDevice = $state('');
	let receipt = $state.raw(null);
	let cancelling = $state(null);
	let fileInput;

	const parse = (text) => new Date(`${text}T00:00`);
	const range = $derived.by(() => {
		if (mode === 'range') return { from: rangeFrom, to: rangeTo };
		if (mode === 'today') return { from: today, to: today };
		if (!day || mode === 'date') return { from: day, to: day };
		const monday = startOfWeek(parse(day));
		return { from: toDateInput(monday), to: toDateInput(addDays(monday, 6)) };
	});
	const rangeError = $derived(
		!range.from || !range.to
			? 'Choose a date.'
			: range.from > range.to
				? 'The start date is after the end date.'
				: ''
	);
	const showDate = (text) =>
		parse(text).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
	const rangeLabel = $derived(
		rangeError
			? ''
			: range.from === range.to
				? parse(range.from).toLocaleDateString('en-PH', { dateStyle: 'full' })
				: `${showDate(range.from)} – ${showDate(range.to)}`
	);

	const NO_DEVICE = 'No device name';
	const deviceOf = (sale) => sale.device || NO_DEVICE;
	const devices = $derived([...new Set(result?.sales.map(deviceOf))].sort());
	const device = $derived(devices.includes(chosenDevice) ? chosenDevice : '');
	const sales = $derived(
		result?.sales.filter((sale) => !device || deviceOf(sale) === device) ?? []
	);
	const deviceTotals = $derived(
		devices.map((name) => [
			name,
			summarize(result.sales.filter((sale) => deviceOf(sale) === name)).total
		])
	);

	const summary = $derived(result && summarize(sales));

	/** How the total compares with the same stretch of time before it. */
	const trend = $derived.by(() => {
		if (!result?.previous) return null;
		const before = summarize(
			result.previous.sales.filter((sale) => !device || deviceOf(sale) === device)
		).total;
		if (!before) return null;
		const change = Math.round(((summary.total - before) / before) * 100);
		const { days } = result.previous;
		let than = `the ${days} days before`;
		if (result.from === today && days === 1) than = 'yesterday at this time';
		else if (days === 1) than = 'the day before';
		else if (mode === 'week')
			than = result.to >= today ? 'this point last week' : 'the week before';
		return { change, than };
	});
	const chart = $derived(
		result &&
			bucketSales(
				sales.filter((sale) => !sale.status),
				result.from,
				result.to
			)
	);
	const busiest = $derived(
		chart?.reduce((best, bar) => (bar.value > best.value ? bar : best), { value: 0 })
	);
	const topProducts = $derived(summary?.topProducts.slice(0, 8) ?? []);

	onMount(async () => {
		try {
			isMain = (await getSettings()).isMain;
		} catch (e) {
			error = e.message;
		}
	});

	let request = 0;
	async function load({ from, to }) {
		const current = ++request;
		try {
			const cashier = isAdmin ? undefined : session.user.username;
			const found = await listSales({ ...dateRange(from, to), cashier });
			const earlier = previousRange(from, to);
			const previous = earlier && {
				days: earlier.days,
				sales: await listSales({ ...earlier, cashier })
			};
			// Ignore a slow answer for dates that are no longer selected.
			if (current !== request) return;
			result = { from, to, sales: found, previous };
			limit = PAGE;
		} catch (e) {
			if (current === request) error = e.message;
		}
	}

	$effect(() => {
		error = '';
		notice = '';
		if (!rangeError) load(range);
	});

	function choose(value) {
		mode = value;
		if (value === 'today') day = today;
	}

	const PRESETS = [
		['Last 7 days', (now) => [addDays(now, -6), now]],
		['Last 30 days', (now) => [addDays(now, -29), now]],
		['This month', (now) => [new Date(now.getFullYear(), now.getMonth(), 1), now]],
		[
			'Last month',
			(now) => [
				new Date(now.getFullYear(), now.getMonth() - 1, 1),
				new Date(now.getFullYear(), now.getMonth(), 0)
			]
		]
	].map(([label, dates]) => {
		const [from, to] = dates(new Date()).map(toDateInput);
		return { label, from, to };
	});

	function step(direction) {
		day = toDateInput(addDays(parse(day), direction * (mode === 'week' ? 7 : 1)));
	}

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

	const exportSales = () =>
		attempt(async () => {
			const { from, to } = result;
			const name = `shad-cafe-sales-${from === to ? from : `${from}-to-${to}`}.csv`;
			if (await saveTextFile(name, salesToCsv(sales))) notice = `Exported ${sales.length} sales.`;
		});

	const importFile = (event) =>
		attempt(async () => {
			const file = event.currentTarget.files[0];
			if (!file) return;
			const text = await file.text();
			fileInput.value = '';
			const { added, updated, skipped } = await importSales(csvToSales(text));
			notice = `Imported ${added} sales.`;
			if (updated) notice += ` Marked ${updated} as voided or refunded.`;
			if (skipped) notice += ` Skipped ${skipped} already here.`;
			await load(range);
		});

	async function confirmCancel(event) {
		event.preventDefault();
		const { sale, status, reason } = cancelling;
		busy = true;
		cancelling.error = '';
		try {
			await cancelSale({ id: sale.id, status, reason, by: session.user.username });
			cancelling = null;
			showToast(status === 'voided' ? 'Sale voided' : 'Sale refunded');
			await load(range);
		} catch (e) {
			cancelling.error = e.message;
		} finally {
			busy = false;
		}
	}
</script>

<div class="mx-auto max-w-6xl p-4 md:p-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<h1 class="text-3xl font-extrabold tracking-tight">{isAdmin ? 'Sales' : 'My sales today'}</h1>
		<div class="flex gap-2">
			{#if isAdmin && isMain}
				<button type="button" class="btn" disabled={busy} onclick={() => fileInput.click()}
					><Upload size={18} />Import</button
				>
			{/if}
			<button
				type="button"
				class="btn"
				disabled={busy || !!rangeError || !sales.length}
				onclick={exportSales}><Download size={18} />Export</button
			>
			<input
				bind:this={fileInput}
				type="file"
				class="hidden"
				aria-label="Sales file"
				onchange={importFile}
			/>
		</div>
	</div>

	{#if isAdmin}
		<div class="mt-4 flex flex-wrap items-end gap-3">
			<div
				class="border-line flex w-full rounded-lg border bg-white p-1 sm:w-auto"
				role="group"
				aria-label="Period"
			>
				{#each MODES as [value, label] (value)}
					<button
						type="button"
						aria-pressed={mode === value}
						onclick={() => choose(value)}
						class="min-h-10 flex-auto rounded-md px-2 text-sm font-semibold whitespace-nowrap sm:px-4 {mode ===
						value
							? 'bg-brand text-white'
							: ''}">{label}</button
					>
				{/each}
			</div>
			{#if mode === 'range'}
				<div class="grid w-full grid-cols-2 gap-2 sm:w-auto">
					<label class="text-muted text-sm">
						From
						<input
							type="date"
							class="field text-ink px-2 text-sm sm:text-base"
							bind:value={rangeFrom}
						/>
					</label>
					<label class="text-muted text-sm">
						To
						<input
							type="date"
							class="field text-ink px-2 text-sm sm:text-base"
							bind:value={rangeTo}
						/>
					</label>
				</div>
				<div class="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
					{#each PRESETS as { label, from, to } (label)}
						{@const current = rangeFrom === from && rangeTo === to}
						<button
							type="button"
							aria-pressed={current}
							class="min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold {current
								? 'bg-brand-soft text-brand'
								: 'bg-white'}"
							onclick={() => {
								rangeFrom = from;
								rangeTo = to;
							}}>{label}</button
						>
					{/each}
				</div>
			{:else if mode !== 'today'}
				<div class="flex w-full items-center gap-2 sm:w-auto">
					<button
						type="button"
						class="btn px-3"
						aria-label="Previous {mode === 'week' ? 'week' : 'day'}"
						disabled={!day}
						onclick={() => step(-1)}><ChevronLeft size={20} /></button
					>
					<input
						type="date"
						class="field min-w-0 flex-1"
						aria-label={mode === 'week' ? 'Any day in the week' : 'Date'}
						bind:value={day}
					/>
					<button
						type="button"
						class="btn px-3"
						aria-label="Next {mode === 'week' ? 'week' : 'day'}"
						disabled={!day || range.to >= today}
						onclick={() => step(1)}><ChevronRight size={20} /></button
					>
				</div>
			{/if}
			{#if devices.length > 1}
				<select
					class="field w-auto"
					aria-label="Device"
					value={device}
					onchange={(e) => (chosenDevice = e.currentTarget.value)}
				>
					<option value="">All devices</option>
					{#each devices as name (name)}<option value={name}>{name}</option>{/each}
				</select>
			{/if}
		</div>
	{/if}

	<div aria-live="polite">
		{#if rangeError || error}<p class="text-danger mt-4">{rangeError || error}</p>{/if}
		{#if notice}<p class="bg-brand-soft text-brand mt-4 rounded-lg px-4 py-3">{notice}</p>{/if}
	</div>

	{#if summary && !rangeError}
		<p class="text-muted mt-5">{rangeLabel}</p>
		<div class="mt-2 grid gap-3 lg:grid-cols-5">
			<div class="bg-brand rounded-xl p-5 text-white lg:col-span-2">
				<p class="text-white/80">Total sales</p>
				<p class="amount mt-1 text-4xl break-words md:text-5xl">{formatMoney(summary.total)}</p>
				{#if trend}
					<p class="mt-2 flex items-center gap-2 text-sm">
						{#if trend.change > 0}
							<TrendingUp size={18} aria-hidden="true" />{trend.change}% more than {trend.than}
						{:else if trend.change < 0}
							<TrendingDown size={18} aria-hidden="true" />{-trend.change}% less than {trend.than}
						{:else}
							Same as {trend.than}
						{/if}
					</p>
				{/if}
				<dl class="mt-5 flex flex-wrap gap-x-8 gap-y-2">
					{#each Object.entries(summary.payments) as [method, amount] (method)}
						<div>
							<dt class="text-sm text-white/80">{method}</dt>
							<dd class="amount">{formatMoney(amount)}</dd>
						</div>
					{/each}
				</dl>
			</div>
			<dl class="grid grid-cols-2 gap-3 min-[360px]:grid-cols-3 lg:col-span-3">
				{#each [['Transactions', summary.count.toLocaleString('en-PH'), 'bg-mango-milk'], ['Items sold', summary.itemCount.toLocaleString('en-PH'), 'bg-latte'], ['Average sale', formatMoney(summary.average), 'bg-ube']] as [label, value, tone] (label)}
					<div
						class="{tone} flex min-w-0 flex-col justify-between gap-3 rounded-xl p-3 last:max-[359px]:col-span-2 md:p-5"
					>
						<dt class="text-xs font-medium sm:text-sm">{label}</dt>
						<dd class="amount text-lg break-words sm:text-2xl md:text-3xl">{value}</dd>
					</div>
				{/each}
			</dl>
		</div>
		<p class="mt-3 text-sm empty:hidden">
			{#if summary.cancelled.count}
				<span class="text-muted"
					>{summary.cancelled.count} voided or refunded ({formatMoney(summary.cancelled.total)}),
					not counted</span
				>
			{/if}
		</p>
		{#if devices.length > 1 && !device}
			<p class="mt-1 text-sm">
				{#each deviceTotals as [name, amount] (name)}
					<span class="mr-5"
						><span class="text-muted">{name}</span>
						<span class="font-medium">{formatMoney(amount)}</span></span
					>
				{/each}
			</p>
		{/if}

		{#if !sales.length}
			<div class="panel mt-4">
				<EmptyState
					icon={ReceiptText}
					title="No sales in this period"
					text={mode === 'today' ? 'Sales show up here as soon as you complete one in POS.' : ''}
				/>
			</div>
		{:else}
			<div class="mt-4 grid gap-4 lg:grid-cols-3">
				<section class="panel p-4 lg:col-span-2">
					<h2 class="text-lg font-bold">
						{result.from === result.to ? 'Sales by hour' : 'Sales by day'}
					</h2>
					<p class="text-muted mb-5 text-sm">
						{#if busiest?.value}Busiest: {busiest.label}, {formatMoney(busiest.value)}{/if}
					</p>
					<BarChart data={chart} label="Sales for {rangeLabel}" />
				</section>
				<section class="panel p-4">
					<h2 class="text-lg font-bold">Best sellers</h2>
					<ol class="mt-2">
						{#each topProducts as product, index (product.name)}
							<li class="flex items-center gap-3 py-1.5">
								<span
									class="font-display inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold {index ===
									0
										? 'bg-mango'
										: 'bg-canvas'}"
									aria-hidden="true">{index + 1}</span
								>
								<span class="min-w-0 flex-1 break-words">{product.name}</span>
								<span class="text-muted shrink-0">{product.qty} sold</span>
							</li>
						{/each}
					</ol>
				</section>
			</div>

			<section class="panel mt-4">
				<h2 class="border-line border-b p-4 text-lg font-bold">Transactions</h2>
				{#each sales.slice(0, limit) as sale (sale.id)}
					<details class="group border-line border-b last:border-b-0">
						<summary class="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2">
							<span class="min-w-0 flex-1">
								<span class="font-semibold">
									{new Date(sale.sold_at).toLocaleString('en-PH', {
										...(result.from === result.to ? {} : { month: 'short', day: 'numeric' }),
										hour: 'numeric',
										minute: '2-digit'
									})}
								</span>
								<span class="text-muted block text-sm break-words"
									>{sale.cashier} · {sale.payment_method}{devices.length > 1
										? ` · ${deviceOf(sale)}`
										: ''}</span
								>
								{#if sale.status}
									<span class="text-danger block text-sm font-medium"
										>{sale.status === 'voided' ? 'Voided' : 'Refunded'}</span
									>
								{/if}
							</span>
							<span class="amount {sale.status ? 'text-muted line-through' : ''}"
								>{formatMoney(sale.total)}</span
							>
							<ChevronDown
								size={18}
								class="text-muted shrink-0 transition-transform group-open:rotate-180"
								aria-hidden="true"
							/>
						</summary>
						<ul class="bg-canvas px-4 py-3 text-sm">
							{#each sale.items as item (item.id)}
								<li class="flex justify-between gap-3 py-1">
									<span>{item.qty} × {item.name}</span><span
										>{formatMoney(item.price * item.qty)}</span
									>
								</li>
							{/each}
							{#if sale.payment_method === 'Cash'}
								<li class="text-muted flex justify-between py-1">
									<span>Cash {formatMoney(sale.cash_received)}</span>
									<span>Change {formatMoney(sale.cash_received - sale.total)}</span>
								</li>
							{/if}
							{#if sale.status}
								<li class="text-muted py-1">
									{sale.status === 'voided' ? 'Voided' : 'Refunded'} by {sale.status_by},
									{new Date(sale.status_at).toLocaleString('en-PH', {
										dateStyle: 'medium',
										timeStyle: 'short'
									})}: {sale.status_reason}
								</li>
							{/if}
							<li class="flex flex-wrap gap-2 pt-2">
								<button type="button" class="btn" onclick={() => (receipt = sale)}>Receipt</button>
								{#if isAdmin && !sale.status}
									<button
										type="button"
										class="btn text-danger"
										onclick={() => (cancelling = { sale, status: 'voided', reason: '', error: '' })}
										>Void or refund</button
									>
								{/if}
							</li>
						</ul>
					</details>
				{/each}
				{#if sales.length > limit}
					<button
						type="button"
						class="text-brand min-h-12 w-full font-medium"
						onclick={() => (limit += PAGE)}
					>
						Show more ({sales.length - limit} left)
					</button>
				{/if}
			</section>
		{/if}
	{/if}
</div>

{#if receipt}
	<Receipt sale={receipt} onclose={() => (receipt = null)} />
{/if}

{#if cancelling}
	<Modal title="Void or refund" onclose={() => (cancelling = null)}>
		<form class="space-y-4" onsubmit={confirmCancel}>
			<p>
				This takes {formatMoney(cancelling.sale.total)} out of the totals for the day of the sale. It
				cannot be undone.
			</p>
			<fieldset class="space-y-1">
				<legend class="sr-only">Type</legend>
				{#each [['voided', 'Void', 'entered by mistake'], ['refunded', 'Refund', 'money given back']] as [value, label, hint] (value)}
					<label class="flex min-h-11 items-center gap-3">
						<input
							type="radio"
							name="status"
							{value}
							class="text-brand focus:ring-brand size-5"
							bind:group={cancelling.status}
						/>
						<span
							><span class="font-medium">{label}</span>
							<span class="text-muted">({hint})</span></span
						>
					</label>
				{/each}
			</fieldset>
			<label class="block">
				<span class="text-sm font-medium">Reason</span>
				<input
					data-autofocus
					class="field mt-1"
					autocomplete="off"
					bind:value={cancelling.reason}
					required
				/>
			</label>
			{#if cancelling.error}<p class="text-danger" role="alert">{cancelling.error}</p>{/if}
			<button class="btn-danger w-full" disabled={busy}>
				{cancelling.status === 'voided' ? 'Void sale' : 'Refund sale'}
			</button>
		</form>
	</Modal>
{/if}
