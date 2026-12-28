import { toDateInput, toTime } from '$lib/utils/dates.js';
import { toAmount } from '$lib/utils/money.js';

/**
 * Connect a receipt printer here: an object with print(text), returning a promise.
 * While this is null, receipts are shown on screen and the Print button stays hidden.
 */
export const printer = null;

/** Characters per line on 58 mm paper. 80 mm paper fits 48. */
const WIDTH = 32;

function wrap(text, width) {
	const lines = [''];
	for (const word of text.split(/\s+/).filter(Boolean)) {
		for (const part of word.match(new RegExp(`.{1,${width}}`, 'gu'))) {
			const line = lines[lines.length - 1];
			if (!line) lines[lines.length - 1] = part;
			else if (line.length + 1 + part.length <= width) lines[lines.length - 1] += ` ${part}`;
			else lines.push(part);
		}
	}
	return lines;
}

const center = (text, width) =>
	wrap(text, width).map((line) => ' '.repeat(Math.floor((width - line.length) / 2)) + line);

const row = (left, right, width) => left.padEnd(width - right.length) + right;

/** Plain text, because thermal printers print text. */
export function buildReceipt(sale, settings, width = WIDTH) {
	const date = new Date(sale.sold_at);
	const rule = '-'.repeat(width);
	const lines = [
		...center(settings.shopName, width),
		...(settings.shopAddress ? center(settings.shopAddress, width) : []),
		rule,
		`No: ${sale.id.slice(0, 8).toUpperCase()}`,
		`Date: ${toDateInput(date)} ${toTime(date)}`,
		...wrap(`Cashier: ${sale.cashier}`, width),
		rule
	];
	for (const item of sale.items) {
		lines.push(...wrap(item.name, width));
		lines.push(
			row(`  ${item.qty} x ${toAmount(item.price)}`, toAmount(item.price * item.qty), width)
		);
	}
	lines.push(
		rule,
		row('TOTAL PHP', toAmount(sale.total), width),
		row(sale.payment_method, toAmount(sale.cash_received), width),
		row('Change', toAmount(sale.cash_received - sale.total), width)
	);
	if (sale.status) lines.push(rule, ...center(`*** ${sale.status.toUpperCase()} ***`, width));
	lines.push(rule);
	if (settings.receiptFooter) lines.push(...center(settings.receiptFooter, width));
	lines.push(...center('This is not an official receipt.', width));
	return lines.join('\n');
}
