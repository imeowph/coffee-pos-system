const ITERATIONS = 150_000;

const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));

async function derive(password, salt, iterations) {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(password),
		'PBKDF2',
		false,
		['deriveBits']
	);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
		key,
		256
	);
	return toHex(new Uint8Array(bits));
}

/** Passwords are never stored, only a salted hash: "iterations:salt:hash". */
export async function hashPassword(password) {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	return `${ITERATIONS}:${toHex(salt)}:${await derive(password, salt, ITERATIONS)}`;
}

export async function verifyPassword(password, stored) {
	const [iterations, salt, hash] = stored.split(':');
	return (await derive(password, fromHex(salt), Number(iterations))) === hash;
}
