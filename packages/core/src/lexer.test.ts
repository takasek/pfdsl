import { describe, expect, it } from "vitest";
import { lex } from "./lexer.js";
import type { TokenType } from "./types/index.js";

function types(src: string): TokenType[] {
	return lex(src).tokens.map((t) => t.type);
}

function values(src: string): string[] {
	return lex(src).tokens.map((t) => t.value);
}

describe("lex", () => {
	it("empty input → [EOF]", () => {
		expect(types("")).toEqual(["EOF"]);
	});

	it("separates adjacent identifiers and distinguishes all three arrows", () => {
		const { tokens, diagnostics } = lex("a>>P->b>>?");
		expect(diagnostics).toEqual([]);
		expect(tokens.map(({ type, value }) => [type, value])).toEqual([
			["ID", "a"],
			["ARROW_INPUT", ">>"],
			["ID", "P"],
			["ARROW_OUTPUT", "->"],
			["ID", "b"],
			["ARROW_FEEDBACK", ">>?"],
			["EOF", ""],
		]);
	});

	it("brackets comma semicolon", () => {
		expect(types("[],;")).toEqual([
			"LBRACKET",
			"RBRACKET",
			"COMMA",
			"SEMICOLON",
			"EOF",
		]);
	});

	it("newline is a token", () => {
		expect(types("\n")).toEqual(["NEWLINE", "EOF"]);
	});

	it("bare-id: ASCII letters and numbers", () => {
		const result = lex("abc123");
		expect(result.tokens[0]?.type).toBe("ID");
		expect(result.tokens[0]?.value).toBe("abc123");
	});

	it("bare-id: underscore and hyphen allowed", () => {
		const result = lex("my_id-name");
		expect(result.tokens[0]?.value).toBe("my_id-name");
	});

	it("bare-id: Unicode letters allowed", () => {
		const result = lex("要件定義");
		expect(result.tokens[0]?.value).toBe("要件定義");
	});

	it("quoted-id: basic string", () => {
		const result = lex('"hello world"');
		expect(result.tokens[0]?.value).toBe("hello world");
	});

	it("decodes quoted escapes and retains the original spelling", () => {
		const spelling = '"a\\"b\\\\c\\nd\\te"';
		const { tokens, diagnostics } = lex(spelling);
		expect(diagnostics).toEqual([]);
		expect(tokens[0]).toMatchObject({
			type: "ID",
			value: 'a"b\\c\nd\te',
			raw: spelling,
		});
	});

	it("quoted-id: # inside is not a comment", () => {
		const result = lex('"id#not-comment"');
		expect(result.tokens[0]?.value).toBe("id#not-comment");
		expect(result.diagnostics).toHaveLength(0);
	});

	it("# starts a comment until EOL (emitted as COMMENT token)", () => {
		expect(types("A # comment\nB")).toEqual([
			"ID",
			"COMMENT",
			"NEWLINE",
			"ID",
			"EOF",
		]);
		expect(values("A # comment\nB")).toEqual(["A", "# comment", "\n", "B", ""]);
	});

	it("whitespace (space, tab) is skipped", () => {
		expect(types("A  \t B")).toEqual(["ID", "ID", "EOF"]);
	});

	it("full chain: position tracking", () => {
		const result = lex("A  >> P");
		const [a, arrow, p] = result.tokens;
		expect(a?.start).toEqual({ line: 1, column: 1, offset: 0 });
		expect(a?.end).toEqual({ line: 1, column: 2, offset: 1 });
		expect(arrow?.start).toEqual({ line: 1, column: 4, offset: 3 });
		expect(p?.start).toEqual({ line: 1, column: 7, offset: 6 });
	});

	it("multiline: line tracking", () => {
		const result = lex("A\nB");
		const bToken = result.tokens.find((t) => t.value === "B");
		expect(bToken?.start.line).toBe(2);
		expect(bToken?.start.column).toBe(1);
	});

	it("points to the unknown character after a supplementary Unicode letter", () => {
		const result = lex("𐐀@");
		const err = result.diagnostics.find((d) => d.severity === "error");
		expect(err?.code).toBe("L002");
		expect(err?.message).toContain("@");
		expect(err?.range.start).toEqual({ line: 1, column: 2, offset: 2 });
		expect(err?.range.end).toEqual({ line: 1, column: 3, offset: 3 });
	});

	it("diagnoses unclosed quotes at newline and EOF and keeps the intervening statement", () => {
		const { tokens, diagnostics } = lex(
			'"unclosed A >> B\nP -> B\n"unfinished',
		);
		expect(diagnostics).toMatchObject([
			{
				code: "L001",
				severity: "error",
				range: { start: { line: 1 }, end: { line: 1 } },
			},
			{
				code: "L001",
				severity: "error",
				range: { start: { line: 3 }, end: { line: 3 } },
			},
		]);
		expect(tokens.map(({ value }) => value)).toEqual([
			"unclosed A >> B",
			"\n",
			"P",
			"->",
			"B",
			"\n",
			"unfinished",
			"",
		]);
	});

	describe("bare-id forbidden characters split tokens (spec.md's bare-id rules)", () => {
		it("semicolon splits IDs", () => {
			expect(types("a;b")).toEqual(["ID", "SEMICOLON", "ID", "EOF"]);
		});

		it("right bracket splits IDs", () => {
			expect(types("a]b")).toEqual(["ID", "RBRACKET", "ID", "EOF"]);
		});

		it("left bracket splits IDs", () => {
			expect(types("a[b")).toEqual(["ID", "LBRACKET", "ID", "EOF"]);
		});

		it("# starts a comment mid-id (does not extend the ID)", () => {
			const result = lex("a#b");
			expect(result.tokens.map((t) => t.type)).toEqual([
				"ID",
				"COMMENT",
				"EOF",
			]);
			expect(result.tokens[0]?.value).toBe("a");
			expect(result.tokens[1]?.value).toBe("#b");
		});

		it("double-quote starts a quoted-id mid-id", () => {
			expect(types('a"b"')).toEqual(["ID", "ID", "EOF"]);
			expect(values('a"b"')).toEqual(["a", "b", ""]);
		});
	});
});

describe("bare ids start with a letter, a number or _ (spec.md's bare-id rules)", () => {
	it.each(["-x", "---", "-処理"])("rejects a bare %s", (id) => {
		const { diagnostics } = lex(`a >> ${id} -> b\n`);
		expect(diagnostics.map((d) => d.code)).toContain("L002");
	});

	it.each(["-x", "---", "-処理"])("accepts %s quoted", (id) => {
		const { tokens, diagnostics } = lex(`a >> ${JSON.stringify(id)} -> b\n`);
		expect(diagnostics).toEqual([]);
		expect(tokens.filter((t) => t.type === "ID").map((t) => t.value)).toEqual([
			"a",
			id,
			"b",
		]);
	});

	it("still reads a hyphen after the first character", () => {
		const { tokens, diagnostics } = lex("a-b >> _c-d -> 1-e\n");
		expect(diagnostics).toEqual([]);
		expect(tokens.filter((t) => t.type === "ID").map((t) => t.value)).toEqual([
			"a-b",
			"_c-d",
			"1-e",
		]);
	});
});
