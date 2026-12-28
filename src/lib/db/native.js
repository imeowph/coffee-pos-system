import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import { prepareSchema } from './schema.js';

const NAME = 'pos_cafe';

/** The SQLite database file stored privately inside the Android app. */
export async function openNativeDb() {
	const sqlite = new SQLiteConnection(CapacitorSQLite);

	// A page reload loses the JS connection while the native one stays open, so reuse it.
	const consistent = (await sqlite.checkConnectionsConsistency()).result;
	const exists = (await sqlite.isConnection(NAME, false)).result;
	const db =
		consistent && exists
			? await sqlite.retrieveConnection(NAME, false)
			: await sqlite.createConnection(NAME, false, 'no-encryption', 1, false);
	await db.open();
	const query = async (sql, params = []) => (await db.query(sql, params)).values ?? [];
	await prepareSchema(query, (sql) => db.execute(`${sql};`));

	return {
		query,
		async run(sql, params = []) {
			await db.run(sql, params);
		},
		async transaction(statements) {
			await db.executeSet(
				statements.map(({ sql, params }) => ({ statement: sql, values: params })),
				true
			);
		}
	};
}
