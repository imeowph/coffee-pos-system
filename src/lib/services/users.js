import { getDb } from '$lib/db/index.js';
import { hashPassword, verifyPassword } from '$lib/utils/password.js';

export const ROLES = ['admin', 'cashier'];
export const MIN_PASSWORD = 6;

const PUBLIC_COLUMNS = 'id, username, role, active, created_at';

export async function listUsers() {
	const db = await getDb();
	return db.query(`SELECT ${PUBLIC_COLUMNS} FROM users ORDER BY username COLLATE NOCASE`);
}

export async function getActiveUser(id) {
	const db = await getDb();
	const [user] = await db.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = ? AND active = 1`, [
		id
	]);
	return user ?? null;
}

export async function hasUsers() {
	const db = await getDb();
	return (await db.query('SELECT id FROM users LIMIT 1')).length > 0;
}

/** Creates the very first account. Refuses once any account exists. */
export async function createFirstAdmin({ username, password }) {
	if (await hasUsers()) throw new Error('An account already exists. Please sign in.');
	return saveUser({ username, password, role: 'admin', active: true });
}

/** Returns the user, or null when the username or password is wrong. */
export async function login(username, password) {
	const db = await getDb();
	const [user] = await db.query('SELECT * FROM users WHERE username = ? AND active = 1', [
		username.trim()
	]);
	if (!user || !(await verifyPassword(password, user.password_hash))) return null;
	return getActiveUser(user.id);
}

/** Adds a user, or updates one when id is given. A blank password keeps the current one. */
export async function saveUser({ id, username, password = '', role, active }) {
	const db = await getDb();
	const name = username.trim();
	if (name.length < 3) throw new Error('Username must be at least 3 characters.');
	if (!ROLES.includes(role)) throw new Error('Choose a role.');
	if ((!id || password) && password.length < MIN_PASSWORD) {
		throw new Error(`Password must be at least ${MIN_PASSWORD} characters.`);
	}
	const taken = await db.query('SELECT id FROM users WHERE username = ? AND id <> ?', [
		name,
		id ?? ''
	]);
	if (taken.length) throw new Error('That username is already used.');

	if (!id) {
		const newId = crypto.randomUUID();
		await db.run(
			'INSERT INTO users (id, username, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, ?, ?)',
			[newId, name, await hashPassword(password), role, active ? 1 : 0, Date.now()]
		);
		return getActiveUser(newId);
	}

	if (role !== 'admin' || !active) await requireAnotherAdmin(db, id);
	const statements = [
		{
			sql: 'UPDATE users SET username = ?, role = ?, active = ? WHERE id = ?',
			params: [name, role, active ? 1 : 0, id]
		}
	];
	if (password) {
		statements.push({
			sql: 'UPDATE users SET password_hash = ? WHERE id = ?',
			params: [await hashPassword(password), id]
		});
	}
	await db.transaction(statements);
	return getActiveUser(id);
}

export async function deleteUser(id) {
	const db = await getDb();
	await requireAnotherAdmin(db, id);
	await db.run('DELETE FROM users WHERE id = ?', [id]);
}

async function requireAnotherAdmin(db, id) {
	const others = await db.query(
		"SELECT id FROM users WHERE role = 'admin' AND active = 1 AND id <> ? LIMIT 1",
		[id]
	);
	if (!others.length) throw new Error('There must always be at least one active admin.');
}
