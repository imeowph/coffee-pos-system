const PLAY_TIME = 2200;
const LEAVE_TIME = 500;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Lets the opening in app.html finish, or a tap skip it, then uncovers the app. */
export async function finishOpening() {
	const opening = document.getElementById('opening');
	if (!opening) return;
	const tapped = new Promise((resolve) => opening.addEventListener('pointerdown', resolve));
	const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	await Promise.race([tapped, wait((still ? 700 : PLAY_TIME) - performance.now())]);
	opening.classList.add('leaving');
	await wait(still ? 0 : LEAVE_TIME);
	opening.remove();
}
