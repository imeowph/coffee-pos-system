// Spreadsheets run cells that start with these as formulas, so they are exported with a leading '.
const FORMULA = /^'*[=+\-@\t\r]/;

const encode = (value) => {
	let text = String(value);
	if (typeof value === 'string' && FORMULA.test(text)) text = `'${text}`;
	return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Undoes the leading ' that toCsv adds. */
const decode = (text) => (text.startsWith("'") && FORMULA.test(text) ? text.slice(1) : text);

export const toCsv = (rows) => rows.map((row) => row.map(encode).join(',')).join('\r\n') + '\r\n';

/**
 * Reads a file that starts with a header row. Returns [{ get, fail }] with one entry per row:
 * get(column) gives the trimmed text, fail(reason) throws an error that names the line.
 */
export function readTable(input, neededColumns, kind) {
	const [header, ...rows] = parseCsv(input);
	const names = header?.cells.map((name) => name.trim().toLowerCase()) ?? [];
	const missing = neededColumns.filter((name) => !names.includes(name));
	if (missing.length) {
		throw new Error(`This is not a Ward Cafe ${kind} file. Missing: ${missing.join(', ')}.`);
	}
	return rows.map(({ line, cells }) => ({
		get: (name) => (cells[names.indexOf(name)] ?? '').trim(),
		fail: (reason) => {
			throw new Error(`Line ${line}: ${reason}. Nothing was imported.`);
		}
	}));
}

/** Returns [{ line, cells }], where line is the line number in the file. Blank lines are skipped. */
export function parseCsv(input) {
	const text = input.replace(/^\uFEFF/, '');
	const rows = [];
	let cells = [];
	let cell = '';
	let quoted = false;
	let line = 1;
	let rowLine = 1;

	const endRow = () => {
		cells.push(decode(cell));
		if (cells.some((value) => value.trim() !== '')) rows.push({ line: rowLine, cells });
		cells = [];
		cell = '';
	};

	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (char === '\n') line++;
		if (quoted) {
			if (char !== '"') cell += char;
			else if (text[i + 1] === '"') cell += text[++i];
			else quoted = false;
		} else if (char === '"' && cell === '') quoted = true;
		else if (char === ',') {
			cells.push(decode(cell));
			cell = '';
		} else if (char === '\n') {
			endRow();
			rowLine = line;
		} else if (char !== '\r') cell += char;
	}
	if (quoted) throw new Error('The file is cut off or has an unclosed quote.');
	endRow();
	return rows;
}
