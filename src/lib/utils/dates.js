const pad = (n) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD, the format date inputs use. */
export const toDateInput = (date) =>
	`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const toTime = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function fromDateInput(text) {
	const [year, month, day] = text.split('-').map(Number);
	return new Date(year, month - 1, day);
}

export function addDays(date, days) {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Monday of the week that contains the date. */
export const startOfWeek = (date) => addDays(date, -((date.getDay() + 6) % 7));

/** From the start of the first day up to, but not including, the day after the last. */
export function dateRange(from, to = from) {
	const start = fromDateInput(from);
	const end = addDays(fromDateInput(to), 1);
	return { start: start.getTime(), end: end.getTime() };
}

/**
 * The same number of days just before a period, to compare it with. When the period is not over
 * yet, the earlier one is cut off at the same point, so a morning is not compared to a whole day.
 * Returns null for a period that has not started.
 */
export function previousRange(from, to, now = Date.now()) {
	const first = fromDateInput(from);
	const { start, end } = dateRange(from, to);
	if (now <= start) return null;
	const days = Math.round((end - start) / 86_400_000);
	const previous = addDays(first, -days).getTime();
	return { start: previous, end: now < end ? previous + (now - start) : start, days };
}

const hourLabel = (hour) => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;

/** Totals per hour for a single day, or per day for anything longer. */
export function bucketSales(sales, from, to) {
	const buckets = new Map();
	if (from === to) {
		const hours = sales.map((sale) => new Date(sale.sold_at).getHours());
		const first = Math.min(8, ...hours);
		const last = Math.max(20, ...hours);
		for (let hour = first; hour <= last; hour++) {
			buckets.set(hour, { label: hourLabel(hour), value: 0 });
		}
		for (const sale of sales) buckets.get(new Date(sale.sold_at).getHours()).value += sale.total;
	} else {
		const end = fromDateInput(to);
		for (let day = fromDateInput(from); day <= end; day = addDays(day, 1)) {
			const label = day.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
			buckets.set(toDateInput(day), { label, value: 0 });
		}
		for (const sale of sales) buckets.get(toDateInput(new Date(sale.sold_at))).value += sale.total;
	}
	return [...buckets.values()];
}
