import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BrowserWindow, Menu, app, dialog, ipcMain, protocol } from 'electron';
import { createStorage } from './storage.js';

const ORIGIN = 'app://ward-cafe';
// Packaged, the built web app is inside. When started from the project it is one folder up.
const WEB = path.join(app.getAppPath(), app.isPackaged ? 'web' : '../build');
const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.woff2': 'font/woff2',
	'.wasm': 'application/wasm'
};
const POLICY =
	"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; object-src 'none'; frame-src 'none'";

protocol.registerSchemesAsPrivileged([
	{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

// Keep this folder name. Changing it would hide the sales already saved there.
app.setPath('userData', path.join(app.getPath('appData'), 'Shad Cafe'));

let window;

/** Serves the web app. Page addresses such as /pos all get index.html. */
async function serve(request) {
	const { host, pathname } = new URL(request.url);
	const wanted = path.join(WEB, decodeURIComponent(pathname));
	if (host !== 'ward-cafe' || !(wanted + path.sep).startsWith(WEB + path.sep)) {
		return new Response(null, { status: 403 });
	}
	const file = path.extname(wanted) ? wanted : path.join(WEB, 'index.html');
	try {
		return new Response(await readFile(file), {
			headers: {
				'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
				'Content-Security-Policy': POLICY
			}
		});
	} catch {
		return new Response(null, { status: 404 });
	}
}

/** Answers the page, and nothing else that might be loaded in the window. */
function handle(channel, action) {
	ipcMain.handle(channel, (event, ...values) => {
		if (!event.senderFrame?.url.startsWith(`${ORIGIN}/`)) throw new Error('Not allowed');
		return action(...values);
	});
}

async function saveTextFile(name, text) {
	const { canceled, filePath } = await dialog.showSaveDialog(window, {
		defaultPath: path.join(app.getPath('documents'), path.basename(name)),
		filters: [{ name: 'CSV file', extensions: ['csv'] }]
	});
	if (canceled) return false;
	await writeFile(filePath, text, 'utf8');
	return true;
}

function openWindow() {
	window = new BrowserWindow({
		width: 1280,
		height: 800,
		minWidth: 360,
		minHeight: 480,
		show: false,
		backgroundColor: '#1f120b',
		webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs') }
	});
	// The menu is never shown. It is there for its keyboard shortcuts.
	window.setMenuBarVisibility(false);
	window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
	window.webContents.on('will-navigate', (event) => {
		if (!event.url.startsWith(`${ORIGIN}/`)) event.preventDefault();
	});
	window.once('ready-to-show', () => window.maximize());
	window.loadURL(`${ORIGIN}/`);
}

function start() {
	const storage = createStorage(path.join(app.getPath('userData'), 'data'));

	app.on('second-instance', () => {
		if (!window) return;
		if (window.isMinimized()) window.restore();
		window.focus();
	});
	app.on('window-all-closed', () => app.quit());

	let saved = false;
	app.on('before-quit', async (event) => {
		if (saved) return;
		event.preventDefault();
		await storage.idle();
		saved = true;
		app.quit();
	});

	app.whenReady().then(async () => {
		const day = new Date().toLocaleDateString('en-CA');
		await storage.backUp(day).catch((error) => console.error('Backup failed', error));

		protocol.handle('app', serve);
		handle('database:read', () => storage.read());
		handle('database:write', (data) => storage.write(data));
		handle('file:save', saveTextFile);
		Menu.setApplicationMenu(
			Menu.buildFromTemplate([
				{
					label: 'View',
					submenu: [
						{ role: 'zoomIn', accelerator: 'CommandOrControl+=' },
						{ role: 'zoomOut' },
						{ role: 'resetZoom' },
						{ role: 'togglefullscreen' }
					]
				}
			])
		);
		openWindow();
	});
}

// Two copies running would overwrite each other's sales.
if (app.requestSingleInstanceLock()) start();
else app.quit();
