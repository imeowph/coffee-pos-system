import { Capacitor } from '@capacitor/core';

let opening;

/** Opens the database once and shares it: { query, run, transaction }. */
export function getDb() {
	opening ??= open().catch((error) => {
		opening = undefined;
		throw error;
	});
	return opening;
}

async function open() {
	if (Capacitor.isNativePlatform()) return (await import('./native.js')).openNativeDb();
	return (await import('./web.js')).openWebDb();
}

/** Lets tests supply their own database. */
export function setDb(db) {
	opening = Promise.resolve(db);
}
