import { getDb } from '$lib/db/index.js';
import { SYNC_CATEGORIES } from '$lib/db/schema.js';
import { readTable, toCsv } from '$lib/utils/csv.js';
import { parseMoney, toAmount } from '$lib/utils/money.js';

const syncCategories = SYNC_CATEGORIES.map((sql) => ({ sql, params: [] }));

export async function listProducts({ activeOnly = false } = {}) {
	const db = await getDb();
	return db.query(
		`SELECT * FROM products ${activeOnly ? 'WHERE active = 1' : ''}
		 ORDER BY category COLLATE NOCASE, name COLLATE NOCASE`
	);
}

/** Adds a product, or updates one when id is given. Price is in centavos. */
export async function saveProduct({ id, name, category, price, active }) {
	const db = await getDb();
	const cleanName = name.trim();
	if (!cleanName) throw new Error('Enter a product name.');
	if (!Number.isInteger(price) || price < 0)
		throw new Error('Enter a valid price, like 120 or 120.50.');

	const values = [cleanName, category.trim(), price, active ? 1 : 0];
	const statement = id
		? {
				sql: 'UPDATE products SET name = ?, category = ?, price = ?, active = ? WHERE id = ?',
				params: [...values, id]
			}
		: {
				sql: 'INSERT INTO products (name, category, price, active, id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
				params: [...values, crypto.randomUUID(), Date.now()]
			};
	await db.transaction([statement, ...syncCategories]);
}

/** Shows a product in POS, or hides it. */
export async function setProductActive(id, active) {
	const db = await getDb();
	await db.run('UPDATE products SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
}

export async function deleteProduct(id) {
	const db = await getDb();
	await db.run('DELETE FROM products WHERE id = ?', [id]);
}

const COLUMNS = ['product_id', 'name', 'category', 'price', 'show_in_pos'];

/** A category without products gets a row of its own, with only the category filled in. */
export function menuToCsv({ products, categories }) {
	const used = new Set(products.map((p) => p.category));
	return (
		'\uFEFF' +
		toCsv([
			COLUMNS,
			...products.map((p) => [
				p.id,
				p.name,
				p.category,
				toAmount(p.price),
				p.active ? 'yes' : 'no'
			]),
			...categories.filter((c) => !used.has(c.name)).map((c) => ['', '', c.name, '', ''])
		])
	);
}

/**
 * Returns { products, categories: [{ name }] }. A product typed in a spreadsheet may leave
 * product_id and show_in_pos empty.
 */
export function csvToMenu(text) {
	const ids = new Set();
	const products = [];
	const categories = new Map();
	for (const { get, fail } of readTable(text, COLUMNS, 'product')) {
		const id = get('product_id');
		const name = get('name');
		const category = get('category');
		if (category && !categories.has(category.toLowerCase())) {
			categories.set(category.toLowerCase(), { name: category });
		}
		if (category && !id && !name && !get('price')) continue;

		if (ids.has(id)) fail('product_id is repeated');
		if (id) ids.add(id);
		const show = get('show_in_pos').toLowerCase() || 'yes';
		if (!['yes', 'no'].includes(show)) fail('show_in_pos must be yes or no');
		products.push({
			id,
			name: name || fail('name is empty'),
			category,
			price: parseMoney(get('price')) ?? fail('price is not a valid amount'),
			active: show === 'yes' ? 1 : 0
		});
	}
	if (!products.length && !categories.size) {
		throw new Error('The file has no products. Nothing was imported.');
	}
	return { products, categories: [...categories.values()] };
}

const nameKey = (p) => JSON.stringify([p.name.toLowerCase(), p.category.toLowerCase()]);

const isSame = (a, b) =>
	a.name === b.name &&
	a.category.toLowerCase() === b.category.toLowerCase() &&
	a.price === b.price &&
	a.active === b.active;

/**
 * Finds the product on this device that each product in the file stands for: the one with the same
 * id, otherwise one with the same name and category. missing holds those the file does not have.
 */
function matchProducts(fromFile, onDevice) {
	const left = new Map(onDevice.map((p) => [p.id, p]));
	const take = (product) => {
		if (product) left.delete(product.id);
		return product;
	};
	const byId = fromFile.map((p) => take(left.get(p.id)));
	const pairs = fromFile.map((product, index) => ({
		product,
		current:
			byId[index] ?? take([...left.values()].find((other) => nameKey(other) === nameKey(product)))
	}));
	return { pairs, missing: [...left.values()] };
}

/** Counts what importing the menu would do to the products on this device. */
export async function compareMenu(menu) {
	const { pairs, missing } = matchProducts(menu.products, await listProducts());
	const known = pairs.filter(({ current }) => current);
	const same = known.filter(({ product, current }) => isSame(product, current)).length;
	return {
		added: pairs.length - known.length,
		updated: known.length - same,
		same,
		missing: missing.length
	};
}

/**
 * Adds and updates products and categories from a file. With removeMissing, those that the file
 * does not have are deleted. Past sales are not affected.
 */
export async function importMenu(menu, { removeMissing }) {
	const db = await getDb();
	const { pairs, missing } = matchProducts(menu.products, await listProducts());
	const oldCategories = await db.query('SELECT id, name FROM categories');
	const findIn = (list, { name }) => list.find((c) => c.name.toLowerCase() === name.toLowerCase());
	const now = Date.now();

	await db.transaction([
		...pairs.map(({ product: p, current }) => {
			const values = [p.name, p.category, p.price, p.active];
			return current
				? {
						sql: 'UPDATE products SET id = ?, name = ?, category = ?, price = ?, active = ? WHERE id = ?',
						params: [p.id || current.id, ...values, current.id]
					}
				: {
						sql: 'INSERT INTO products (id, name, category, price, active, created_at) VALUES (?, ?, ?, ?, ?, ?)',
						params: [p.id || crypto.randomUUID(), ...values, now]
					};
		}),
		...menu.categories.map((category) => {
			const old = findIn(oldCategories, category);
			return old
				? { sql: 'UPDATE categories SET name = ? WHERE id = ?', params: [category.name, old.id] }
				: {
						sql: 'INSERT INTO categories (id, name) VALUES (?, ?)',
						params: [crypto.randomUUID(), category.name]
					};
		}),
		...(removeMissing
			? [
					...missing.map(({ id }) => ({ sql: 'DELETE FROM products WHERE id = ?', params: [id] })),
					...oldCategories
						.filter((category) => !findIn(menu.categories, category))
						.map(({ id }) => ({ sql: 'DELETE FROM categories WHERE id = ?', params: [id] }))
				]
			: []),
		...syncCategories
	]);
}
