const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export const formatMoney = (centavos) => peso.format(centavos / 100);

/** 12550 -> "125.50" */
export const toAmount = (centavos) => (centavos / 100).toFixed(2);

/** The exact total, then what a customer is likely to hand over: 325 -> 325, 350, 400, 500, 1000. */
export function quickCash(total) {
	const roundUp = (bill) => Math.ceil(total / bill) * bill;
	return [...new Set([total, ...[5000, 10000, 20000, 50000, 100000].map(roundUp)])];
}

/** "125.50" -> 12550. Returns null when the text is not a valid amount. */
export function parseMoney(text) {
	const clean = String(text ?? '')
		.trim()
		.replace(/,/g, '');
	if (!/^\d{1,9}(\.\d{1,2})?$/.test(clean)) return null;
	return Math.round(Number(clean) * 100);
}
