import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createStorage } from '../desktop/storage.js';

let folder;
beforeEach(async () => (folder = await mkdtemp(path.join(tmpdir(), 'shad-cafe-'))));
afterEach(() => rm(folder, { recursive: true }));

it('starts empty, then keeps the last of many saves', async () => {
	const storage = createStorage(folder);
	expect(await storage.read()).toBeNull();
	await storage.backUp('2026-12-27');
	for (let i = 0; i <= 20; i++) storage.write(Buffer.from(`version ${i}`));
	await storage.idle();
	expect(String(await createStorage(folder).read())).toBe('version 20');
	expect((await readdir(folder)).sort()).toEqual(['backups', 'shad-cafe.db']);
});

it('backs up once a day and keeps 14', async () => {
	const storage = createStorage(folder);
	const backup = (day) => path.join(folder, 'backups', `shad-cafe-2026-12-${day}.db`);
	await storage.write(Buffer.from('morning'));
	await storage.backUp('2026-12-10');
	await storage.write(Buffer.from('evening'));
	await storage.backUp('2026-12-10');
	expect(String(await readFile(backup(10)))).toBe('morning');
	for (let day = 11; day <= 24; day++) await storage.backUp(`2026-12-${day}`);
	const names = await readdir(path.join(folder, 'backups'));
	expect(names).toHaveLength(14);
	expect(names).not.toContain('shad-cafe-2026-12-10.db');
});
