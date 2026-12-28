// Money is stored as whole centavos. Dates are stored as epoch milliseconds.
// Every statement must be safe to run again, because they run each time the app starts.
export const SCHEMA = [
	`CREATE TABLE IF NOT EXISTS users (
		id TEXT PRIMARY KEY NOT NULL,
		username TEXT NOT NULL UNIQUE COLLATE NOCASE,
		password_hash TEXT NOT NULL,
		role TEXT NOT NULL,
		active INTEGER NOT NULL DEFAULT 1,
		created_at INTEGER NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS products (
		id TEXT PRIMARY KEY NOT NULL,
		name TEXT NOT NULL,
		category TEXT NOT NULL DEFAULT '',
		price INTEGER NOT NULL,
		active INTEGER NOT NULL DEFAULT 1,
		created_at INTEGER NOT NULL
	)`,
	// Products refer to a category by name. Renaming one updates its products.
	`CREATE TABLE IF NOT EXISTS categories (
		id TEXT PRIMARY KEY NOT NULL,
		name TEXT NOT NULL UNIQUE COLLATE NOCASE
	)`,
	// Sales keep their own copy of names and prices, so editing a product or user never rewrites history.
	`CREATE TABLE IF NOT EXISTS sales (
		id TEXT PRIMARY KEY NOT NULL,
		sold_at INTEGER NOT NULL,
		cashier TEXT NOT NULL,
		payment_method TEXT NOT NULL,
		total INTEGER NOT NULL,
		cash_received INTEGER NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS sale_items (
		id TEXT PRIMARY KEY NOT NULL,
		sale_id TEXT NOT NULL,
		line INTEGER NOT NULL,
		name TEXT NOT NULL,
		price INTEGER NOT NULL,
		qty INTEGER NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS settings (
		key TEXT PRIMARY KEY NOT NULL,
		value TEXT NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_sales_sold_at ON sales (sold_at)`,
	`CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items (sale_id)`
];

/**
 * Creates any category that products use but the list does not have, then makes the products
 * use the same capital letters as the list.
 */
export const SYNC_CATEGORIES = [
	`INSERT INTO categories (id, name)
		SELECT lower(hex(randomblob(16))), category FROM products
		WHERE category <> '' AND category COLLATE NOCASE NOT IN (SELECT name FROM categories)
		GROUP BY category COLLATE NOCASE`,
	`UPDATE products
		SET category = (SELECT name FROM categories WHERE name = products.category)
		WHERE category <> ''`
];

// Columns added to the sales table after the first release.
const SALES_COLUMNS = [
	['device', "TEXT NOT NULL DEFAULT ''"],
	// Empty for a normal sale, otherwise 'voided' or 'refunded'.
	['status', "TEXT NOT NULL DEFAULT ''"],
	['status_at', 'INTEGER NOT NULL DEFAULT 0'],
	['status_by', "TEXT NOT NULL DEFAULT ''"],
	['status_reason', "TEXT NOT NULL DEFAULT ''"]
];

/** Creates the tables, or brings the ones from an older version up to date. */
export async function prepareSchema(query, execute) {
	for (const sql of SCHEMA) await execute(sql);
	const existing = await query("SELECT name FROM pragma_table_info('sales')");
	const names = existing.map((column) => column.name);
	for (const [name, definition] of SALES_COLUMNS) {
		if (!names.includes(name)) await execute(`ALTER TABLE sales ADD COLUMN ${name} ${definition}`);
	}
	for (const sql of SYNC_CATEGORIES) await execute(sql);
	// Default shop names from older versions, which were saved along with any other setting.
	await execute(
		`DELETE FROM settings WHERE key = 'shopName' AND value IN ('"POS-Cafe"', '"Shad Cafe"')`
	);
}
