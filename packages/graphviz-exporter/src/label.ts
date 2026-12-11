const MIN_WRAP_RATIO = 0.3;
const LINE_HEAD_FORBIDDEN = /[、。，．）}\]」』】！？!?]/;
const LINE_END_FORBIDDEN = /[（{[「『【]/;
const BREAK_CHARS = /[、。，．,.\s()（）「」『』【】[\]=]/;

// Times New Roman em widths (per 1000 units), font size = 14pt
const FONT_SIZE = 14;

export function isDisplayableLabel(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

export function displayNodeLabel(
	id: string,
	value: unknown,
): string | undefined {
	return isDisplayableLabel(value) && value !== id ? value : undefined;
}

const CHAR_EM: Record<string, number> = {
	" ": 250,
	"!": 333,
	'"': 408,
	"#": 500,
	$: 500,
	"%": 833,
	"&": 778,
	"'": 180,
	"(": 333,
	")": 333,
	"*": 500,
	"+": 564,
	",": 250,
	"-": 333,
	".": 250,
	"/": 278,
	"0": 500,
	"1": 500,
	"2": 500,
	"3": 500,
	"4": 500,
	"5": 500,
	"6": 500,
	"7": 500,
	"8": 500,
	"9": 500,
	":": 278,
	";": 278,
	"<": 564,
	"=": 564,
	">": 564,
	"?": 444,
	"@": 921,
	A: 722,
	B: 667,
	C: 667,
	D: 722,
	E: 611,
	F: 556,
	G: 722,
	H: 722,
	I: 333,
	J: 389,
	K: 722,
	L: 611,
	M: 889,
	N: 722,
	O: 722,
	P: 556,
	Q: 722,
	R: 667,
	S: 556,
	T: 611,
	U: 722,
	V: 722,
	W: 944,
	X: 722,
	Y: 722,
	Z: 611,
	"[": 333,
	"\\": 278,
	"]": 333,
	"^": 469,
	_: 500,
	"`": 333,
	a: 444,
	b: 500,
	c: 444,
	d: 500,
	e: 444,
	f: 333,
	g: 500,
	h: 500,
	i: 278,
	j: 278,
	k: 500,
	l: 278,
	m: 778,
	n: 500,
	o: 500,
	p: 500,
	q: 500,
	r: 333,
	s: 389,
	t: 278,
	u: 500,
	v: 500,
	w: 722,
	x: 500,
	y: 500,
	z: 444,
	"{": 480,
	"|": 200,
	"}": 480,
	"~": 541,
};

export function measureTextWidth(text: string): number {
	let w = 0;
	for (const ch of text) {
		const cp = ch.codePointAt(0) ?? 0;
		if (
			(cp >= 0x3040 && cp <= 0x309f) || // hiragana
			(cp >= 0x30a0 && cp <= 0x30ff) || // katakana
			(cp >= 0x4e00 && cp <= 0x9fff) || // CJK unified
			(cp >= 0xf900 && cp <= 0xfaff) || // CJK compatibility
			(cp >= 0xff00 && cp <= 0xffef) // fullwidth
		) {
			w += FONT_SIZE; // full-width = 1em
		} else {
			w += ((CHAR_EM[ch] ?? 500) / 1000) * FONT_SIZE;
		}
	}
	return w;
}

// Carry trailing opening brackets and any intervening whitespace to the next line.
function beforeOpeningBrackets(line: string, end: number): number {
	let split = end;
	for (let i = end - 1; i >= 0; i--) {
		const char = line[i]!;
		if (LINE_END_FORBIDDEN.test(char)) split = i;
		else if (!/\s/.test(char)) return split;
	}
	// A line containing only whitespace and openers needs a following character.
	return 0;
}

export function wrapLabel(text: string, maxWidthPx: number): string {
	if (measureTextWidth(text) <= maxWidthPx) return text;

	const lines: string[] = [];
	let currentLine = "";

	// Preserve trailing whitespace on the last line.
	const content = text.trimEnd();
	for (const char of content) {
		const testLine = currentLine + char;

		if (measureTextWidth(testLine) > maxWidthPx && currentLine.length > 0) {
			// A character that may not open a line hangs past the width instead
			// of being carried over — otherwise the overflow check moves it to
			// the next line and puts a 、 or ） at its head.
			if (LINE_HEAD_FORBIDDEN.test(char)) {
				currentLine = testLine;
				continue;
			}

			let lineEnd = beforeOpeningBrackets(currentLine, currentLine.length);
			let nextStart = lineEnd;

			if (!BREAK_CHARS.test(char)) {
				for (let j = lineEnd - 1; j >= 0; j--) {
					const breakChar = currentLine[j]!;
					if (
						!BREAK_CHARS.test(breakChar) ||
						LINE_END_FORBIDDEN.test(breakChar)
					)
						continue;
					const space = /\s/.test(breakChar);
					const end = beforeOpeningBrackets(currentLine, space ? j : j + 1);
					// Consume only a space at the chosen break.
					const start = space && end === j ? j + 1 : end;
					if (end === 0 || LINE_HEAD_FORBIDDEN.test(currentLine.charAt(start)))
						continue;
					if (
						measureTextWidth(currentLine.slice(0, start)) <=
						maxWidthPx * MIN_WRAP_RATIO
					)
						continue;
					lineEnd = end;
					nextStart = start;
					break;
				}
			}

			if (lineEnd > 0) lines.push(currentLine.slice(0, lineEnd));
			currentLine = currentLine.slice(nextStart) + char;
		} else {
			currentLine = testLine;
		}
	}

	if (currentLine) lines.push(currentLine);
	return lines.join("\n") + text.slice(content.length);
}
