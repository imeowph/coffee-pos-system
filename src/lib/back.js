import { Capacitor } from '@capacitor/core';

/**
 * Turns Android's Back button into a cancelable "appback" event on window. When nothing in the
 * app handles it, the app goes to the background, which keeps the current order.
 */
export async function listenForBack() {
	if (!Capacitor.isNativePlatform()) return;
	const { App } = await import('@capacitor/app');
	await App.addListener('backButton', () => {
		const unhandled = window.dispatchEvent(new Event('appback', { cancelable: true }));
		if (unhandled) App.minimizeApp();
	});
}
