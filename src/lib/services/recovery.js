import { getDb } from '$lib/db/index.js';
import { MIN_PASSWORD, getActiveUser } from '$lib/services/users.js';
import { hashPassword, verifyPassword } from '$lib/utils/password.js';

/** Hash of the recovery key that works until it is changed in Settings. */
const DEFAULT_KEY_HASH =
	'150000:d7268650755901a1b80d4c03f6bb9fa6:74eeeb856447085a88a7443030c6eeacb7e3503603d9b7425755249a75d32360';
const SETTING = 'recoveryKey';
const MIN_KEY = 6;

// Phone keyboards like to add capitals and spaces, so those are ignored.
const normalize = (key) => key.trim().toLowerCase();

async function requireKey(db, key) {
	const [row] = await db.query('SELECT value FROM settings WHERE key = ?', [SETTING]);
	const stored = row ? JSON.parse(row.value) : DEFAULT_KEY_HASH;
	if (!(await verifyPassword(normalize(key), stored))) throw new Error('Wrong recovery key.');
}

/** True until someone sets their own key. */
export async function usesDefaultKey() {
	const db = await getDb();
	return !(await db.query('SELECT key FROM settings WHERE key = ?', [SETTING])).length;
}

/** Returns the admin accounts that can be reset. Throws when the key is wrong. */
export async function unlockRecovery(key) {
	const db = await getDb();
	await requireKey(db, key);
	return db.query(
		"SELECT id, username FROM users WHERE role = 'admin' AND active = 1 ORDER BY username COLLATE NOCASE"
	);
}

/** Sets a new password for an admin and returns that user. */
export async function resetAdminPassword({ key, id, password }) {
	const db = await getDb();
	await requireKey(db, key);
	if (password.length < MIN_PASSWORD) {
		throw new Error(`Password must be at least ${MIN_PASSWORD} characters.`);
	}
	const user = await getActiveUser(id);
	if (user?.role !== 'admin') throw new Error('Choose an admin account.');
	await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [
		await hashPassword(password),
		id
	]);
	return user;
}

export async function changeRecoveryKey(key) {
	if (normalize(key).length < MIN_KEY) {
		throw new Error(`Recovery key must be at least ${MIN_KEY} characters.`);
	}
	const db = await getDb();
	await db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [
		SETTING,
		JSON.stringify(await hashPassword(normalize(key)))
	]);
}
