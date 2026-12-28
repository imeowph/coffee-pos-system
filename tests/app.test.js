import initSqlJs from 'sql.js';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { setDb } from '$lib/db/index.js';
import { createSqlJsDb } from '$lib/db/sqljs.js';
import * as categories from '$lib/services/categories.js';
import * as products from '$lib/services/products.js';
import { buildReceipt } from '$lib/services/receipt.js';
import * as recovery from '$lib/services/recovery.js';
import { getSettings, saveSettings } from '$lib/services/settings.js';
import * as sales from '$lib/services/sales.js';
import * as users from '$lib/services/users.js';
import {
	bucketSales,
	dateRange,
	previousRange,
	startOfWeek,
	toDateInput
} from '$lib/utils/dates.js';
import { parseMoney, quickCash } from '$lib/utils/money.js';

let SQL;
const newDb = async () => setDb(await createSqlJsDb(SQL));
const EVER = { start: 0, end: 8.64e15 };

beforeAll(async () => {
	SQL = await initSqlJs();
});
beforeEach(newDb);

const sell = (over = {}) =>
	sales.createSale({
		items: [
			{ name: 'Latte', price: 12050, qty: 2 },
			{ name: '=Cake, "big"', price: 9900, qty: 1 }
		],
		cashier: 'ana',
		paymentMethod: 'Cash',
		cashReceived: 50000,
		...over
	});

const exportMenu = async () =>
	products.menuToCsv({
		products: await products.listProducts(),
		categories: await categories.listCategories()
	});

describe('users', () => {
	const admin = { username: 'Boss', password: 'secret1' };

	it('creates only one first admin and signs in', async () => {
		await users.createFirstAdmin(admin);
		await expect(users.createFirstAdmin(admin)).rejects.toThrow('already exists');
		const user = await users.login(' boss ', 'secret1');
		expect(user.role).toBe('admin');
		expect(user).not.toHaveProperty('password_hash');
		expect(await users.login('Boss', 'wrong')).toBeNull();
		expect(await users.login('nobody', 'secret1')).toBeNull();
	});

	it('changes username and password, and blank keeps the password', async () => {
		await users.createFirstAdmin(admin);
		const base = { username: 'ana', role: 'cashier', active: true };
		const { id } = await users.saveUser({ ...base, password: 'first123' });
		await users.saveUser({ ...base, id, username: 'anna', password: '' });
		expect(await users.login('anna', 'first123')).toBeTruthy();
		await users.saveUser({ ...base, id, username: 'anna', password: 'second123' });
		expect(await users.login('anna', 'first123')).toBeNull();
		expect(await users.login('anna', 'second123')).toBeTruthy();
		await users.saveUser({ ...base, id, username: 'anna', active: false });
		expect(await users.login('anna', 'second123')).toBeNull();
		await expect(users.saveUser({ ...base, username: 'BOSS', password: 'abcdef' })).rejects.toThrow(
			'already used'
		);
	});

	it('never loses the last admin', async () => {
		const { id } = await users.createFirstAdmin(admin);
		const change = (over) =>
			users.saveUser({ id, username: 'Boss', role: 'admin', active: true, ...over });
		await expect(change({ role: 'cashier' })).rejects.toThrow('at least one');
		await expect(change({ active: false })).rejects.toThrow('at least one');
		await expect(users.deleteUser(id)).rejects.toThrow('at least one');
	});
});

describe('forgotten password', () => {
	it('resets an admin password with the key only', async () => {
		const { id } = await users.createFirstAdmin({ username: 'Boss', password: 'secret1' });
		await users.saveUser({ username: 'ana', password: 'cashier1', role: 'cashier', active: true });
		const cashier = await users.login('ana', 'cashier1');
		expect(await recovery.usesDefaultKey()).toBe(true);
		await recovery.changeRecoveryKey('Blue Cup 42');
		expect(await recovery.usesDefaultKey()).toBe(false);
		const key = ' blue cup 42';

		await expect(recovery.unlockRecovery('wrong')).rejects.toThrow('Wrong recovery key');
		expect(await recovery.unlockRecovery(key)).toEqual([{ id, username: 'Boss' }]);
		const reset = (over) => recovery.resetAdminPassword({ key, id, password: 'newpass1', ...over });
		await expect(reset({ key: 'wrong' })).rejects.toThrow('Wrong recovery key');
		await expect(reset({ password: 'abc' })).rejects.toThrow('at least');
		await expect(reset({ id: cashier.id })).rejects.toThrow('admin account');
		expect(await users.login('Boss', 'secret1')).toBeTruthy();
		await reset();
		expect(await users.login('Boss', 'secret1')).toBeNull();
		expect(await users.login('Boss', 'newpass1')).toBeTruthy();

		await saveSettings({ ...(await getSettings()), shopName: 'My Cafe' });
		await expect(recovery.unlockRecovery(key)).resolves.toHaveLength(1);
	});
});

describe('products', () => {
	it('adds, edits, hides and deletes', async () => {
		await products.saveProduct({ name: ' Latte ', category: 'Coffee', price: 12000, active: true });
		const [latte] = await products.listProducts();
		expect(latte).toMatchObject({ name: 'Latte', price: 12000, active: 1 });
		await products.saveProduct({ ...latte, price: 13000, active: false });
		expect(await products.listProducts({ activeOnly: true })).toEqual([]);
		expect((await products.listProducts())[0].price).toBe(13000);
		await products.setProductActive(latte.id, true);
		expect(await products.listProducts({ activeOnly: true })).toHaveLength(1);
		await products.deleteProduct(latte.id);
		expect(await products.listProducts()).toEqual([]);
		await expect(
			products.saveProduct({ name: 'X', category: '', price: null, active: true })
		).rejects.toThrow('valid price');
	});
});

describe('categories', () => {
	const names = async () =>
		(await categories.listCategories()).map((c) => [c.name, c.product_count]);
	const product = (name, category) =>
		products.saveProduct({ name, category, price: 100, active: true });

	it('renames and deletes without losing products', async () => {
		await categories.saveCategory({ name: ' Coffee ' });
		await categories.saveCategory({ name: 'Pastry' });
		await product('Latte', 'Coffee');
		await expect(categories.saveCategory({ name: 'COFFEE' })).rejects.toThrow('already exists');
		await expect(categories.saveCategory({ name: ' ' })).rejects.toThrow('Enter');
		const [coffee, pastry] = await categories.listCategories();
		await expect(categories.saveCategory({ id: pastry.id, name: 'coffee' })).rejects.toThrow(
			'already'
		);
		await categories.saveCategory({ id: coffee.id, name: 'Hot Drinks' });
		expect(await names()).toEqual([
			['Hot Drinks', 1],
			['Pastry', 0]
		]);
		expect((await products.listProducts())[0].category).toBe('Hot Drinks');
		await categories.deleteCategory(coffee.id);
		expect(await names()).toEqual([['Pastry', 0]]);
		expect(await products.listProducts()).toMatchObject([{ name: 'Latte', category: '' }]);
	});

	it('come along when a product list is imported', async () => {
		await product('Latte', 'Coffee');
		await categories.saveCategory({ name: 'Seasonal' });
		const csv = await exportMenu();
		await newDb();
		await product('Old', 'Leftover');
		await products.importMenu(products.csvToMenu(csv), { removeMissing: true });
		expect(await names()).toEqual([
			['Coffee', 1],
			['Seasonal', 0]
		]);
	});

	it('are created from the products of an older version', async () => {
		const old = new SQL.Database();
		old.run(`CREATE TABLE products (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
			category TEXT NOT NULL DEFAULT '', price INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1,
			created_at INTEGER NOT NULL)`);
		old.run(`INSERT INTO products VALUES ('1','A','Coffee',1,1,1), ('2','B','coffee',1,1,1),
			('3','C','',1,1,1), ('4','D','Tea',1,1,1)`);
		const db = await createSqlJsDb(SQL, old.export());
		setDb(db);
		const list = await names();
		expect(list.map(([name, count]) => [name.toLowerCase(), count])).toEqual([
			['coffee', 2],
			['tea', 1]
		]);
		expect(new Set((await products.listProducts()).map((p) => p.category)).size).toBe(3);
	});
});

describe('sales', () => {
	it('saves totals and refuses too little cash', async () => {
		expect((await sell()).total).toBe(34000);
		await expect(sell({ cashReceived: 33999 })).rejects.toThrow('less than');
		await expect(sell({ cashReceived: null })).rejects.toThrow('less than');
		await sell({ paymentMethod: 'GCash', cashReceived: null });
		const summary = sales.summarize(await sales.listSales(EVER));
		expect(summary).toMatchObject({ total: 68000, count: 2, itemCount: 6, average: 34000 });
		expect(summary.payments).toEqual({ Cash: 34000, GCash: 34000 });
		expect(summary.topProducts[0]).toEqual({ name: 'Latte', qty: 4, total: 48200 });
	});

	it('exports, imports into an empty database, and skips duplicates', async () => {
		await sell();
		await sell({ paymentMethod: 'GCash' });
		const before = await sales.listSales(EVER);
		const csv = sales.salesToCsv(before);
		expect(csv).toContain(`"'=Cake, ""big"""`);

		await newDb();
		const parsed = sales.csvToSales(csv);
		expect(await sales.importSales(parsed)).toEqual({ added: 2, updated: 0, skipped: 0 });
		expect(await sales.importSales(parsed)).toEqual({ added: 0, updated: 0, skipped: 2 });
		const byId = (list) => [...list].sort((a, b) => a.id.localeCompare(b.id));
		expect(byId(await sales.listSales(EVER))).toEqual(byId(before));
	});

	it('rejects damaged files and names the line', async () => {
		await sell();
		const csv = sales.salesToCsv(await sales.listSales(EVER));
		expect(() => sales.csvToSales('a,b\n1,2')).toThrow('not a Ward Cafe');
		expect(() => sales.csvToSales('')).toThrow('not a Ward Cafe');
		expect(() => sales.csvToSales(csv.replace('120.50,2', '120.50,x'))).toThrow('Line 2: qty');
		expect(() => sales.csvToSales(csv.replace('120.50,2', '120.50,3'))).toThrow('add up');
	});
});

describe('void and refund', () => {
	const cancel = (id, over) =>
		sales.cancelSale({ id, status: 'voided', by: 'boss', reason: 'Wrong item', ...over });

	it('keeps the sale but takes it out of the totals, once', async () => {
		const { id } = await sell();
		await sell();
		await expect(cancel(id, { reason: ' ' })).rejects.toThrow('reason');
		await cancel(id);
		await expect(cancel(id, { status: 'refunded' })).rejects.toThrow('already voided');
		const list = await sales.listSales(EVER);
		expect(list.find((sale) => sale.id === id)).toMatchObject({
			status: 'voided',
			status_by: 'boss',
			status_reason: 'Wrong item'
		});
		expect(sales.summarize(list)).toMatchObject({
			total: 34000,
			count: 1,
			itemCount: 3,
			average: 34000,
			payments: { Cash: 34000, GCash: 0 },
			cancelled: { count: 1, total: 34000 }
		});
	});

	it('passes a later refund on to the main device, and never undoes one', async () => {
		const { id } = await sell();
		const before = sales.salesToCsv(await sales.listSales(EVER));
		await cancel(id, { status: 'refunded' });
		const after = sales.salesToCsv(await sales.listSales(EVER));

		await newDb();
		await sales.importSales(sales.csvToSales(before));
		const refund = sales.csvToSales(after);
		expect(await sales.importSales(refund)).toEqual({ added: 0, updated: 1, skipped: 0 });
		await sales.importSales(sales.csvToSales(before));
		expect(await sales.listSales(EVER)).toMatchObject([refund[0]]);
	});
});

describe('more than one device', () => {
	it('labels sales with the device and filters by cashier', async () => {
		const settings = await getSettings();
		expect(settings).toMatchObject({ isMain: true });
		await expect(saveSettings({ ...settings, isMain: false })).rejects.toThrow('its own name');
		await saveSettings({ ...settings, isMain: false, deviceName: 'Counter 2' });
		expect(await getSettings()).toMatchObject({ isMain: false, deviceName: 'Counter 2' });
		await sell();
		await sell({ cashier: 'ben' });
		const own = await sales.listSales({ ...EVER, cashier: 'ben' });
		expect(own).toHaveLength(1);
		expect(own[0].device).toBe('Counter 2');
	});

	it('copies the product list', async () => {
		await products.saveProduct({
			name: 'Latte, hot',
			category: 'Coffee',
			price: 12050,
			active: true
		});
		await products.saveProduct({ name: 'Old', category: '', price: 0, active: false });
		const strip = (list) => list.map(({ created_at, ...rest }) => (void created_at, rest));
		const original = await products.listProducts();
		const csv = await exportMenu();

		await newDb();
		await products.saveProduct({ name: 'Leftover', category: '', price: 1, active: true });
		await products.importMenu(products.csvToMenu(csv), { removeMissing: true });
		expect(strip(await products.listProducts())).toEqual(strip(original));
		expect(() => products.csvToMenu(csv.replace('120.50', 'x'))).toThrow('price');
		expect(() => products.csvToMenu(csv.split('\r\n')[0])).toThrow('no products');
	});
});

describe('importing a menu', () => {
	const add = (name, category, price) =>
		products.saveProduct({ name, category, price, active: true });
	const menu = async () =>
		(await products.listProducts()).map((p) => [p.name, p.category, p.price, p.active]);

	it('adds and updates, and only removes when asked', async () => {
		await add('Latte', 'Coffee', 12000);
		await add('Mocha', 'Coffee', 14000);
		const csv = (await exportMenu()).replace('120.00', '125.00');
		await products.deleteProduct((await products.listProducts())[1].id);
		await add('Muffin', 'Pastry', 6000);

		const file = products.csvToMenu(csv);
		expect(await products.compareMenu(file)).toEqual({ added: 1, updated: 1, same: 0, missing: 1 });
		await products.importMenu(file, { removeMissing: false });
		expect(await menu()).toEqual([
			['Latte', 'Coffee', 12500, 1],
			['Mocha', 'Coffee', 14000, 1],
			['Muffin', 'Pastry', 6000, 1]
		]);
		expect(await products.compareMenu(file)).toEqual({ added: 0, updated: 0, same: 2, missing: 1 });
		await products.importMenu(file, { removeMissing: true });
		expect((await menu()).map(([name]) => name)).toEqual(['Latte', 'Mocha']);
		expect((await categories.listCategories()).map((c) => c.name)).toEqual(['Coffee']);
	});

	it('takes a list typed in a spreadsheet, twice, without duplicates', async () => {
		await add('Latte', 'Coffee', 12000);
		const file = products.csvToMenu(
			'product_id,name,category,price,show_in_pos\r\n,latte,coffee,130,\r\n,Taho,Snacks,40,no\r\n,,Drinks,,\r\n'
		);
		await products.importMenu(file, { removeMissing: false });
		await products.importMenu(file, { removeMissing: false });
		expect(await menu()).toEqual([
			['latte', 'coffee', 13000, 1],
			['Taho', 'Snacks', 4000, 0]
		]);
		expect((await categories.listCategories()).map((c) => c.name)).toEqual([
			'coffee',
			'Drinks',
			'Snacks'
		]);
		const bad = 'product_id,name,category,price,show_in_pos\r\n,,Coffee,50,yes\r\n';
		expect(() => products.csvToMenu(bad)).toThrow('Line 2: name is empty');
	});
});

describe('updating from version 1.0', () => {
	it('keeps existing sales and reads old files', async () => {
		const old = new SQL.Database();
		old.run(`CREATE TABLE sales (id TEXT PRIMARY KEY NOT NULL, sold_at INTEGER NOT NULL,
			cashier TEXT NOT NULL, payment_method TEXT NOT NULL, total INTEGER NOT NULL,
			cash_received INTEGER NOT NULL)`);
		old.run("INSERT INTO sales VALUES ('old', 5, 'ana', 'Cash', 100, 100)");
		setDb(await createSqlJsDb(SQL, old.export()));
		expect(await sales.listSales(EVER)).toMatchObject([{ id: 'old', device: '', status: '' }]);
		await sell();
		expect(await sales.listSales(EVER)).toHaveLength(2);

		const file =
			'sale_id,sold_at,date,time,cashier,payment_method,sale_total,cash_received,product,unit_price,qty,line_total\r\n' +
			's1,2026-12-28T09:40:05.334Z,2026-12-28,17:40,ana,GCash,100.00,100.00,Tea,100.00,1,100.00\r\n';
		expect(sales.csvToSales(file)).toMatchObject([{ id: 's1', total: 10000, status: '' }]);
	});
});

describe('shop name', () => {
	const reopenWith = async (shopName) => {
		const db = await createSqlJsDb(SQL);
		setDb(db);
		await saveSettings({ ...(await getSettings()), shopName, receiptFooter: 'Salamat!' });
		const { prepareSchema } = await import('$lib/db/schema.js');
		await prepareSchema(db.query, db.run);
		return getSettings();
	};

	it('replaces only the old defaults', async () => {
		expect(await reopenWith('POS-Cafe')).toMatchObject({
			shopName: 'Ward Cafe',
			receiptFooter: 'Salamat!'
		});
		expect((await reopenWith('Shad Cafe')).shopName).toBe('Ward Cafe');
		expect((await reopenWith('Kape ni Ward')).shopName).toBe('Kape ni Ward');
	});
});

describe('receipt', () => {
	it('fits the paper and shows the amounts', async () => {
		const sale = await sell({
			items: [{ name: 'Iced Spanish Latte with Oat Milk and Extra Shot', price: 12050, qty: 2 }]
		});
		const lines = buildReceipt(sale, await getSettings()).split('\n');
		expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(32);
		expect(lines).toContain('  2 x 120.50              241.00');
		expect(lines).toContain('Change                    259.00');
	});
});

describe('dates and money', () => {
	it('uses Monday weeks and whole local days', () => {
		expect(toDateInput(startOfWeek(new Date(2026, 11, 27)))).toBe('2026-12-21');
		expect(toDateInput(startOfWeek(new Date(2026, 11, 28)))).toBe('2026-12-28');
		const { start, end } = dateRange('2026-12-31');
		expect(start).toBe(new Date(2026, 11, 31).getTime());
		expect(end).toBe(new Date(2027, 0, 1).getTime());
	});

	it('groups by hour or by day without losing sales', () => {
		const list = [
			{ sold_at: new Date(2026, 11, 28, 0, 5).getTime(), total: 100 },
			{ sold_at: new Date(2026, 11, 28, 23, 59).getTime(), total: 200 }
		];
		const sum = (buckets) => buckets.reduce((total, bucket) => total + bucket.value, 0);
		const hours = bucketSales(list, '2026-12-28', '2026-12-28');
		expect([hours.length, hours[0].label, sum(hours)]).toEqual([24, '12 AM', 300]);
		const days = bucketSales(list, '2026-12-28', '2027-01-03');
		expect([days.length, sum(days)]).toEqual([7, 300]);
	});

	it('compares with the same stretch of time before', () => {
		const at = (...parts) => new Date(...parts).getTime();
		expect(previousRange('2026-12-28', '2026-12-28', at(2026, 11, 28, 10, 30))).toEqual({
			start: at(2026, 11, 27),
			end: at(2026, 11, 27, 10, 30),
			days: 1
		});
		expect(previousRange('2026-12-21', '2026-12-27', at(2026, 11, 28))).toEqual({
			start: at(2026, 11, 14),
			end: at(2026, 11, 21),
			days: 7
		});
		expect(previousRange('2026-12-29', '2026-12-29', at(2026, 11, 28))).toBeNull();
	});

	it('suggests cash amounts, also above the largest bill', () => {
		expect(quickCash(32500)).toEqual([32500, 35000, 40000, 50000, 100000]);
		expect(quickCash(124000)).toEqual([124000, 125000, 130000, 140000, 150000, 200000]);
		expect(quickCash(100000)).toEqual([100000]);
	});

	it('reads amounts strictly', () => {
		expect(['120', '1,250.5', '0.29', '', 'abc', '-5', '1.234'].map(parseMoney)).toEqual([
			12000,
			125050,
			29,
			null,
			null,
			null,
			null
		]);
	});
});
