import { copyFile, mkdir, open, readFile, readdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';

const FILE = 'shad-cafe.db';
const BACKUPS_KEPT = 14;
const BACKUP_NAME = /^shad-cafe-\d{4}-\d{2}-\d{2}\.db$/;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Antivirus programs can hold a file for a moment, which makes Windows refuse to replace it. */
async function replaceFile(from, to) {
	for (let attempt = 1; ; attempt++) {
		try {
			return await rename(from, to);
		} catch (error) {
			if (attempt === 10 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error;
			await wait(50 * attempt);
		}
	}
}

/** Writes next to the target first, so a power cut leaves the old file or the new one, never half. */
async function writeSafely(target, data) {
	const draft = `${target}.new`;
	const file = await open(draft, 'w');
	try {
		await file.writeFile(data);
		await file.sync();
	} finally {
		await file.close();
	}
	await replaceFile(draft, target);
}

/** The database file in a folder, with one backup for each day the app was opened. */
export function createStorage(folder) {
	const target = path.join(folder, FILE);
	const backups = path.join(folder, 'backups');
	let last = Promise.resolve();

	return {
		/** Returns the saved database, or null the first time. */
		async read() {
			await last;
			try {
				return await readFile(target);
			} catch (error) {
				if (error.code === 'ENOENT') return null;
				throw error;
			}
		},

		/** Saves one at a time, in the order asked. */
		write(data) {
			const saved = last.then(async () => {
				await mkdir(folder, { recursive: true });
				await writeSafely(target, data);
			});
			last = saved.catch(() => {});
			return saved;
		},

		/** Resolves when nothing is being saved. */
		idle: () => last,

		/** Copies the database as it was when the app opened. day: YYYY-MM-DD */
		async backUp(day) {
			await mkdir(backups, { recursive: true });
			const names = (await readdir(backups)).filter((name) => BACKUP_NAME.test(name)).sort();
			const name = `shad-cafe-${day}.db`;
			if (names.includes(name)) return;
			try {
				await copyFile(target, path.join(backups, name));
			} catch (error) {
				if (error.code === 'ENOENT') return;
				throw error;
			}
			const old = [...names, name].sort().slice(0, -BACKUPS_KEPT);
			for (const each of old) await rm(path.join(backups, each));
		}
	};
}
