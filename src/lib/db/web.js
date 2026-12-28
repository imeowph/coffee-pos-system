import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { createSqlJsDb } from './sqljs.js';

const STORE = 'files';
const KEY = 'pos_cafe.db';

const asPromise = (request) =>
	new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});

/** Keeps the database in this browser. Used during development. */
async function browserStorage() {
	const request = indexedDB.open('pos-cafe', 1);
	request.onupgradeneeded = () => request.result.createObjectStore(STORE);
	const storage = await asPromise(request);
	return {
		read: () => asPromise(storage.transaction(STORE).objectStore(STORE).get(KEY)),
		write: (data) =>
			asPromise(storage.transaction(STORE, 'readwrite').objectStore(STORE).put(data, KEY))
	};
}

/** Keeps the database in a file on the computer. See desktop/main.js. */
const desktopStorage = ({ readDatabase, writeDatabase }) => ({
	read: readDatabase,
	write: writeDatabase
});

export async function openWebDb() {
	const storage = window.desktop ? desktopStorage(window.desktop) : await browserStorage();
	const bytes = await storage.read();
	const SQL = await initSqlJs({ locateFile: () => wasmUrl });
	return createSqlJsDb(SQL, bytes, storage.write);
}
