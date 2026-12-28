import { getDb } from '$lib/db/index.js';

const DEFAULTS = {
	deviceName: 'Main device',
	// The main device collects sales from the others and owns the product list.
	isMain: true,
	shopName: 'Ward Cafe',
	shopAddress: '',
	receiptFooter: 'Thank you!'
};

export async function getSettings() {
	const db = await getDb();
	const rows = await db.query('SELECT key, value FROM settings');
	return { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)])) };
}

export async function saveSettings(settings) {
	const values = {
		deviceName: settings.deviceName.trim(),
		isMain: Boolean(settings.isMain),
		shopName: settings.shopName.trim(),
		shopAddress: settings.shopAddress.trim(),
		receiptFooter: settings.receiptFooter.trim()
	};
	if (!values.deviceName) throw new Error('Enter a device name.');
	if (!values.shopName) throw new Error('Enter a shop name.');
	if (!values.isMain && values.deviceName === DEFAULTS.deviceName) {
		throw new Error('Give this device its own name, like Counter 2.');
	}
	const db = await getDb();
	await db.transaction(
		Object.entries(values).map(([key, value]) => ({
			sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
			params: [key, JSON.stringify(value)]
		}))
	);
}
