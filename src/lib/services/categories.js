import { getDb } from '$lib/db/index.js';

/**
 * Each category with product_count, the number of products in it, and number, which never
 * changes and decides its color.
 */
export async function listCategories() {
	const db = await getDb();
	return db.query(
		`SELECT id, name, rowid AS number, (SELECT COUNT(*) FROM products WHERE category = categories.name) AS product_count
		 FROM categories ORDER BY name COLLATE NOCASE`
	);
}

/** Adds a category, or renames one, together with its products, when id is given. */
export async function saveCategory({ id, name }) {
	const db = await getDb();
	const cleanName = name.trim();
	if (!cleanName) throw new Error('Enter a category name.');
	const taken = await db.query('SELECT id FROM categories WHERE name = ? AND id <> ?', [
		cleanName,
		id ?? ''
	]);
	if (taken.length) throw new Error('That category already exists.');

	if (!id) {
		await db.run('INSERT INTO categories (id, name) VALUES (?, ?)', [
			crypto.randomUUID(),
			cleanName
		]);
		return;
	}
	await db.transaction([
		{
			sql: 'UPDATE products SET category = ? WHERE category = (SELECT name FROM categories WHERE id = ?)',
			params: [cleanName, id]
		},
		{ sql: 'UPDATE categories SET name = ? WHERE id = ?', params: [cleanName, id] }
	]);
}

/** Deletes the category only. Its products stay, without a category. */
export async function deleteCategory(id) {
	const db = await getDb();
	await db.transaction([
		{
			sql: "UPDATE products SET category = '' WHERE category = (SELECT name FROM categories WHERE id = ?)",
			params: [id]
		},
		{ sql: 'DELETE FROM categories WHERE id = ?', params: [id] }
	]);
}
