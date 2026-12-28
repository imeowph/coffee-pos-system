import { hideToast } from '$lib/toast.svelte.js';
import { getActiveUser, hasUsers } from '$lib/services/users.js';

const KEY = 'pos-cafe-user';

export const session = $state({ ready: false, needsSetup: false, user: null });

/** Restores the signed-in user after a page reload. Closing the app signs out. */
export async function startSession() {
	session.needsSetup = !(await hasUsers());
	const id = sessionStorage.getItem(KEY);
	session.user = id ? await getActiveUser(id) : null;
	session.ready = true;
}

export function signIn(user) {
	sessionStorage.setItem(KEY, user.id);
	session.needsSetup = false;
	session.user = user;
}

export function signOut() {
	sessionStorage.removeItem(KEY);
	cart.items = [];
	cart.open = false;
	hideToast();
	session.user = null;
}

/**
 * The order being taken. Kept here so it survives moving between pages.
 * open: whether a phone shows the order instead of the products.
 */
export const cart = $state({ items: [], open: false });

export const cartCount = () => cart.items.reduce((sum, item) => sum + item.qty, 0);

const CASHIER_PAGES = ['/pos', '/sales'];

export const canOpen = (user, path) =>
	user.role === 'admin' || CASHIER_PAGES.some((page) => path.startsWith(page));
