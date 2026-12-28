/** open: whether the on-screen keyboard is taking up part of the screen. */
export const keyboard = $state({ open: false });

const KEYBOARD_MIN_HEIGHT = 120;
const NO_KEYBOARD = ['date', 'checkbox', 'radio', 'file'];

const opensKeyboard = (element) =>
	element instanceof HTMLInputElement &&
	!NO_KEYBOARD.includes(element.type) &&
	element.inputMode !== 'none';

/** Search goes to the top, to leave room for its results. Other fields go to the middle. */
function reveal(field) {
	field.scrollIntoView({ block: field.type === 'search' ? 'start' : 'center' });
}

/**
 * The keyboard makes the window shorter, so a window well below its usual height with a text field
 * in use means the keyboard is open. Returns a function that stops watching.
 */
export function watchKeyboard() {
	// Window width -> the tallest height seen, as turning the phone changes both.
	const tallest = {};

	function measure() {
		const { innerWidth: width, innerHeight: height } = window;
		tallest[width] = Math.max(tallest[width] ?? 0, height);
		const field = document.activeElement;
		keyboard.open = tallest[width] - height > KEYBOARD_MIN_HEIGHT && opensKeyboard(field);
		if (keyboard.open) requestAnimationFrame(() => reveal(field));
	}

	function moved({ target }) {
		if (keyboard.open && opensKeyboard(target)) reveal(target);
	}

	measure();
	window.addEventListener('resize', measure);
	document.addEventListener('focusin', moved);
	return () => {
		window.removeEventListener('resize', measure);
		document.removeEventListener('focusin', moved);
	};
}
