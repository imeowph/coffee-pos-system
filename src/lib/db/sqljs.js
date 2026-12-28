import { prepareSchema } from './schema.js';

/**
 * SQLite compiled to WebAssembly. Used on computers, in the browser and in tests.
 * @param SQL an initialised sql.js module
 * @param bytes a previously saved database, if any
 * @param save called with the database bytes after each write
 */
export async function createSqlJsDb(SQL, bytes, save = async () => {}) {
	const db = new SQL.Database(bytes);
	async function query(sql, params = []) {
		const statement = db.prepare(sql);
		try {
			statement.bind(params);
			const rows = [];
			while (statement.step()) rows.push(statement.getAsObject());
			return rows;
		} finally {
			statement.free();
		}
	}
	await prepareSchema(query, async (sql) => db.run(sql));

	async function transaction(statements) {
		db.run('BEGIN');
		try {
			for (const { sql, params } of statements) db.run(sql, params);
			db.run('COMMIT');
		} catch (error) {
			db.run('ROLLBACK');
			throw error;
		}
		await save(db.export());
	}

	return {
		query,
		run: (sql, params = []) => transaction([{ sql, params }]),
		transaction
	};
}
