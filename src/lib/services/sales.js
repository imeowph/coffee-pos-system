import { getDb } from '$lib/db/index.js';
import { getSettings } from '$lib/services/settings.js';
import { readTable, toCsv } from '$lib/utils/csv.js';
import { toDateInput, toTime } from '$lib/utils/dates.js';
import { parseMoney, toAmount } from '$lib/utils/money.js';

export const PAYMENT_METHODS = ['Cash', 'GCash'];
export const CANCEL_STATUSES = ['voided', 'refunded'];

const SALE_COLUMNS = [
	'id',
	'sold_at',
	'cashier',
	'payment_method',
	'total',
	'cash_received',
	'device',
	'status',
	'status_at',
	'status_by',
	'status_reason'
];

const sumItems = (items) => items.reduce((sum, item) => sum + item.price * item.qty, 0);

function insertStatements(sale) {
	return [
		{
			sql: `INSERT INTO sales (${SALE_COLUMNS.join(', ')}) VALUES (${SALE_COLUMNS.map(() => '?').join(', ')})`,
			params: SALE_COLUMNS.map((column) => sale[column])
		},
		...sale.items.map((item, line) => ({
			sql: 'INSERT INTO sale_items (id, sale_id, line, name, price, qty) VALUES (?, ?, ?, ?, ?, ?)',
			params: [`${sale.id}:${line}`, sale.id, line, item.name, item.price, item.qty]
		}))
	];
}

/** Items are [{ name, price, qty }]. Amounts are in centavos. */
export async function createSale({ items, cashier, paymentMethod, cashReceived }) {
	if (!items.length) throw new Error('The order is empty.');
	if (!PAYMENT_METHODS.includes(paymentMethod)) throw new Error('Choose a payment method.');
	const total = sumItems(items);
	const received = paymentMethod === 'Cash' ? cashReceived : total;
	if (!Number.isInteger(received) || received < total) {
		throw new Error('Cash received is less than the total.');
	}
	const sale = {
		id: crypto.randomUUID(),
		sold_at: Date.now(),
		cashier,
		payment_method: paymentMethod,
		total,
		cash_received: received,
		device: (await getSettings()).deviceName,
		status: '',
		status_at: 0,
		status_by: '',
		status_reason: '',
		items
	};
	const db = await getDb();
	await db.transaction(insertStatements(sale));
	return sale;
}

const cancelStatement = (sale) => ({
	sql: "UPDATE sales SET status = ?, status_at = ?, status_by = ?, status_reason = ? WHERE id = ? AND status = ''",
	params: [sale.status, sale.status_at, sale.status_by, sale.status_reason, sale.id]
});

/**
 * Voids a sale entered by mistake, or refunds one where the money was given back.
 * The sale stays on record but no longer counts in the totals.
 */
export async function cancelSale({ id, status, by, reason }) {
	if (!CANCEL_STATUSES.includes(status)) throw new Error('Choose void or refund.');
	if (!reason.trim()) throw new Error('Enter a reason.');
	const db = await getDb();
	const [sale] = await db.query('SELECT status FROM sales WHERE id = ?', [id]);
	if (!sale) throw new Error('This sale no longer exists.');
	if (sale.status) throw new Error(`This sale is already ${sale.status}.`);
	await db.transaction([
		cancelStatement({
			id,
			status,
			status_at: Date.now(),
			status_by: by,
			status_reason: reason.trim()
		})
	]);
}

/** Sales from start up to, but not including, end. Newest first, each with its items. Give a cashier for only theirs. */
export async function listSales({ start, end, cashier }) {
	const db = await getDb();
	const sales = await db.query(
		'SELECT * FROM sales WHERE sold_at >= ? AND sold_at < ? ORDER BY sold_at DESC',
		[start, end]
	);
	const items = await db.query(
		`SELECT sale_items.* FROM sale_items JOIN sales ON sales.id = sale_items.sale_id
		 WHERE sales.sold_at >= ? AND sales.sold_at < ? ORDER BY sale_items.line`,
		[start, end]
	);
	const byId = new Map(sales.map((sale) => [sale.id, { ...sale, items: [] }]));
	for (const item of items) byId.get(item.sale_id)?.items.push(item);
	const all = [...byId.values()];
	return cashier ? all.filter((sale) => sale.cashier === cashier) : all;
}

/** Voided and refunded sales are left out of everything except "cancelled". */
export function summarize(sales) {
	const products = new Map();
	const payments = Object.fromEntries(PAYMENT_METHODS.map((method) => [method, 0]));
	let total = 0;
	let itemCount = 0;
	let count = 0;
	const cancelled = { count: 0, total: 0 };
	for (const sale of sales) {
		if (sale.status) {
			cancelled.count += 1;
			cancelled.total += sale.total;
			continue;
		}
		count += 1;
		total += sale.total;
		payments[sale.payment_method] += sale.total;
		for (const item of sale.items) {
			itemCount += item.qty;
			const product = products.get(item.name) ?? { name: item.name, qty: 0, total: 0 };
			product.qty += item.qty;
			product.total += item.price * item.qty;
			products.set(item.name, product);
		}
	}
	return {
		total,
		count,
		cancelled,
		itemCount,
		average: count ? Math.round(total / count) : 0,
		payments,
		topProducts: [...products.values()].sort((a, b) => b.qty - a.qty || b.total - a.total)
	};
}

const COLUMNS = [
	'sale_id',
	'sold_at',
	'date',
	'time',
	'cashier',
	'payment_method',
	'sale_total',
	'cash_received',
	'product',
	'unit_price',
	'qty',
	'line_total',
	'device',
	'status',
	'status_at',
	'status_by',
	'status_reason'
];

const OPTIONAL = [
	'date',
	'time',
	'line_total',
	// Files from version 1.0 do not have these.
	'device',
	'status',
	'status_at',
	'status_by',
	'status_reason'
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const parseIso = (text) => (ISO_DATE.test(text) ? Date.parse(text) : NaN);

/** One row per product sold. The file opens in Excel and can be imported again. */
export function salesToCsv(sales) {
	const rows = sales.flatMap((sale) => {
		const date = new Date(sale.sold_at);
		return sale.items.map((item) => [
			sale.id,
			date.toISOString(),
			toDateInput(date),
			toTime(date),
			sale.cashier,
			sale.payment_method,
			toAmount(sale.total),
			toAmount(sale.cash_received),
			item.name,
			toAmount(item.price),
			item.qty,
			toAmount(item.price * item.qty),
			sale.device,
			sale.status,
			sale.status ? new Date(sale.status_at).toISOString() : '',
			sale.status_by,
			sale.status_reason
		]);
	});
	return '\uFEFF' + toCsv([COLUMNS, ...rows]);
}

/** Reads an exported file. Throws, naming the line, if anything in it is not valid. */
export function csvToSales(text) {
	const needed = COLUMNS.filter((name) => !OPTIONAL.includes(name));
	const sales = new Map();
	for (const { get, fail } of readTable(text, needed, 'sales')) {
		const money = (name) => parseMoney(get(name)) ?? fail(`${name} is not a valid amount`);

		const id = get('sale_id') || fail('sale_id is empty');
		const sold_at = parseIso(get('sold_at'));
		if (Number.isNaN(sold_at)) fail('sold_at is not a valid date');
		const payment_method = get('payment_method');
		if (!PAYMENT_METHODS.includes(payment_method)) fail('payment_method must be Cash or GCash');
		const status = get('status');
		if (status && !CANCEL_STATUSES.includes(status)) fail('status must be voided or refunded');
		const status_at = status ? parseIso(get('status_at')) : 0;
		if (Number.isNaN(status_at)) fail('status_at is not a valid date');
		if (!/^[1-9]\d{0,5}$/.test(get('qty'))) fail('qty is not a whole number');

		const details = {
			id,
			sold_at,
			cashier: get('cashier'),
			payment_method,
			total: money('sale_total'),
			cash_received: money('cash_received'),
			device: get('device'),
			status,
			status_at,
			status_by: get('status_by'),
			status_reason: get('status_reason')
		};
		const sale = sales.get(id) ?? { ...details, items: [], fail };
		if (Object.keys(details).some((key) => sale[key] !== details[key])) {
			fail('details do not match the other rows of the same sale');
		}
		sale.items.push({
			name: get('product') || fail('product is empty'),
			price: money('unit_price'),
			qty: Number(get('qty'))
		});
		sales.set(id, sale);
	}

	return [...sales.values()].map(({ fail, ...sale }) => {
		if (sumItems(sale.items) !== sale.total) fail('the products do not add up to sale_total');
		if (sale.cash_received < sale.total) fail('cash_received is less than sale_total');
		return sale;
	});
}

/**
 * Adds the sales that are not in the database yet, and voids or refunds the ones that were
 * cancelled on the other device since the last import. All or nothing.
 */
export async function importSales(sales) {
	const db = await getDb();
	const rows = await db.query('SELECT id, status FROM sales');
	const existing = new Map(rows.map((row) => [row.id, row.status]));
	const added = sales.filter((sale) => !existing.has(sale.id));
	const updated = sales.filter((sale) => sale.status && existing.get(sale.id) === '');
	const statements = [...added.flatMap(insertStatements), ...updated.map(cancelStatement)];
	if (statements.length) await db.transaction(statements);
	return {
		added: added.length,
		updated: updated.length,
		skipped: sales.length - added.length - updated.length
	};
}
