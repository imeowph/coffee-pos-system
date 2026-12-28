import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export default {
	appId: 'com.poscafe.app',
	productName: 'Ward Cafe',
	extraMetadata: { version },
	files: ['main.js', 'storage.js', 'preload.cjs', { from: '../build', to: 'web' }],
	electronLanguages: ['en-US'],
	win: { target: [{ target: 'nsis', arch: ['x64'] }], icon: 'icon.png' },
	nsis: {
		artifactName: 'Ward-Cafe-Setup-${version}.${ext}',
		// Sales stay on the computer when the app is removed.
		deleteAppDataOnUninstall: false
	}
};
