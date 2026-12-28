import { Capacitor } from '@capacitor/core';

/**
 * Android: opens the share sheet (save to Files, Drive, email...). Windows: asks where to save.
 * Browser: downloads the file. Returns false when cancelled.
 */
export async function saveTextFile(name, text) {
	if (Capacitor.isNativePlatform()) {
		const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
		const { Share } = await import('@capacitor/share');
		const { uri } = await Filesystem.writeFile({
			path: name,
			data: text,
			directory: Directory.Cache,
			encoding: Encoding.UTF8
		});
		try {
			await Share.share({ title: name, files: [uri] });
		} catch (error) {
			if (!/cancel/i.test(error?.message ?? '')) throw error;
			return false;
		}
		return true;
	}

	if (window.desktop) return window.desktop.saveTextFile(name, text);

	const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
	const link = Object.assign(document.createElement('a'), { href: url, download: name });
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
	return true;
}
