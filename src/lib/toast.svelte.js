export const toast = $state({ message: '', action: null });

let timer;

/** Shows a short message. action is optional: { label, run }. */
export function showToast(message, action = null) {
	clearTimeout(timer);
	toast.message = message;
	toast.action = action;
	timer = setTimeout(hideToast, action ? 7000 : 3000);
}

export function hideToast() {
	clearTimeout(timer);
	toast.message = '';
	toast.action = null;
}
