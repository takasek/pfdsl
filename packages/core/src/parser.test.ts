import { describe, expect, it } from "vitest";
import { lex } from "./lexer.js";
import { parseTokens } from "./parser.js";
import type {
	ChainStatement,
	FeedbackEdgeStatement,
	InputEdgeStatement,
	NodeDeclStatement,
	OutputEdgeStatement,
} from "./types/index.js";

function parse(src: string) {
	const { tokens } = lex(src);
	return parseTokens(tokens);
}

function errorCodes(src: string): string[] {
	const { diagnostics } = parse(src);
	return diagnostics
		.filter((d) => d.severity === "error")
		.map((d) => d.code ?? "");
}

describe("parseTokens", () => {
	it("empty input → empty document", () => {
		const { document } = parse("");
		expect(document.statements).toHaveLength(0);
	});

	it("chain A >> P -> B", () => {
		const { document, diagnostics } = parse("A >> P -> B");
		expect(diagnostics).toHaveLength(0);
		expect(document.statements).toHaveLength(1);
		const stmt = document.statements[0] as ChainStatement;
		expect(stmt.type).toBe("chain");
		expect(stmt.head.ids[0]?.value).toBe("A");
		expect(stmt.segments).toHaveLength(1);
		expect(stmt.segments[0]?.op).toBe(">>");
		expect(stmt.segments[0]?.process.value).toBe("P");
		expect(stmt.segments[0]?.output?.ids[0]?.value).toBe("B");
	});

	it("keeps feedback distinct from ordinary inputs along a chain", () => {
		const { document, diagnostics } = parse("A >> P -> B >>? Q -> C >> R -> D");
		expect(diagnostics).toEqual([]);
		expect(document.statements).toMatchObject([
			{
				type: "chain",
				head: { ids: [{ value: "A" }] },
				segments: [
					{
						op: ">>",
						process: { value: "P" },
						output: { ids: [{ value: "B" }] },
					},
					{
						op: ">>?",
						process: { value: "Q" },
						output: { ids: [{ value: "C" }] },
					},
					{
						op: ">>",
						process: { value: "R" },
						output: { ids: [{ value: "D" }] },
					},
				],
			},
		]);
	});

	it("input edge A >> P", () => {
		const { document } = parse("A >> P");
		const stmt = document.statements[0] as InputEdgeStatement;
		expect(stmt.type).toBe("input-edge");
		expect(stmt.artifact.ids[0]?.value).toBe("A");
		expect(stmt.process.value).toBe("P");
	});

	it("feedback edge A >>? P", () => {
		const { document } = parse("A >>? P");
		const stmt = document.statements[0] as FeedbackEdgeStatement;
		expect(stmt.type).toBe("feedback-edge");
		expect(stmt.artifact.ids[0]?.value).toBe("A");
		expect(stmt.process.value).toBe("P");
	});

	it("output edge P -> A", () => {
		const { document } = parse("P -> A");
		const stmt = document.statements[0] as OutputEdgeStatement;
		expect(stmt.type).toBe("output-edge");
		expect(stmt.process.value).toBe("P");
		expect(stmt.artifact.ids[0]?.value).toBe("A");
	});

	it("set notation [a, b] >> P -> [x, y]", () => {
		const { document } = parse("[a, b] >> P -> [x, y]");
		const stmt = document.statements[0] as ChainStatement;
		expect(stmt.head.ids.map((i) => i.value)).toEqual(["a", "b"]);
		expect(stmt.segments[0]?.output?.ids.map((i) => i.value)).toEqual([
			"x",
			"y",
		]);
	});

	it("resumes after an invalid statement at either separator and keeps valid statements in order", () => {
		const { document, diagnostics } = parse(
			">> bad\nA >> P; >> junk; Q -> B\nR",
		);
		expect(diagnostics).toMatchObject([
			{
				severity: "error",
				code: "P001",
				range: { start: { line: 1, column: 1 } },
			},
			{
				severity: "error",
				code: "P001",
				range: { start: { line: 2, column: 9 } },
			},
		]);
		expect(document.statements).toMatchObject([
			{
				type: "input-edge",
				artifact: { ids: [{ value: "A" }] },
				process: { value: "P" },
			},
			{
				type: "output-edge",
				process: { value: "Q" },
				artifact: { ids: [{ value: "B" }] },
			},
			{ type: "node-decl", id: { value: "R" } },
		]);
	});

	describe("negative tests — error codes", () => {
		it("P002: empty artifact set [ ]", () => {
			expect(errorCodes("[] >> P -> B")).toContain("P002");
		});

		it("P003: missing identifier after comma in set [A,]", () => {
			expect(errorCodes("[A,] >> P -> B")).toContain("P003");
		});

		it("P004: missing artifact after ->  in output-edge start", () => {
			expect(errorCodes("P ->")).toContain("P004");
		});

		it("P005: missing >> after artifact (A B)", () => {
			expect(errorCodes("A B")).toContain("P005");
		});

		it("P006: missing process identifier after >> (A >> >>)", () => {
			expect(errorCodes("A >> >> B")).toContain("P006");
		});

		it("P007: missing artifact after -> in chain (A >> P ->)", () => {
			expect(errorCodes("A >> P ->")).toContain("P007");
		});

		it("P008: missing process identifier in chain continuation (A >> P -> B >> ->)", () => {
			expect(errorCodes("A >> P -> B >> ->")).toContain("P008");
		});

		it("P010: missing artifact in chain continuation output (A >> P -> B >> Q ->)", () => {
			expect(errorCodes("A >> P -> B >> Q ->")).toContain("P010");
		});

		it("P011: unclosed artifact set [A B", () => {
			expect(errorCodes("[A B >> P -> C")).toContain("P011");
		});
	});

	it("chain ending with bare >> process: A >> P -> B >> Q", () => {
		const { document, diagnostics } = parse("A >> P -> B >> Q");
		expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
		const stmt = document.statements[0] as ChainStatement;
		expect(stmt.type).toBe("chain");
		expect(stmt.segments).toHaveLength(2);
		expect(stmt.segments[1]?.process.value).toBe("Q");
		expect(stmt.segments[1]?.output).toBeNull();
	});

	it("chain with feedback op: A >>? P -> B", () => {
		const { document } = parse("A >>? P -> B");
		const stmt = document.statements[0] as ChainStatement;
		expect(stmt.segments[0]?.op).toBe(">>?");
	});

	describe("line continuation", () => {
		it("list end + NEWLINE + leading op = continuation", () => {
			const { document, diagnostics } = parse("[a, b]\n  >> P -> X");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(1);
			const stmt = document.statements[0] as ChainStatement;
			expect(stmt.type).toBe("chain");
			expect(stmt.head.ids.map((i) => i.value)).toEqual(["a", "b"]);
		});

		it("single ID + NEWLINE + leading op = continuation", () => {
			const { document, diagnostics } = parse("A\n  >> P -> B");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(1);
		});

		it("output edge with NEWLINE before ->: P\\n -> A", () => {
			const { document, diagnostics } = parse("P\n  -> A");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(1);
			const stmt = document.statements[0] as OutputEdgeStatement;
			expect(stmt.type).toBe("output-edge");
		});

		it("chain segment break: A >> P -> B\\n  >> Q -> C", () => {
			const { document, diagnostics } = parse("A >> P -> B\n  >> Q -> C");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			const stmt = document.statements[0] as ChainStatement;
			expect(stmt.segments).toHaveLength(2);
		});

		it("blank line forces statement boundary: [a,b]\\n\\n>> P -> X errors", () => {
			// The set becomes a statement of its own, so it is missing its `>>`
			// (P005) and the orphaned continuation is a syntax error (P001).
			const codes = errorCodes("[a, b]\n\n>> P -> X");
			expect(codes).toContain("P005");
			expect(codes).toContain("P001");
		});

		it("comment line between is allowed (no blank): [a,b]\\n# note\\n>> P -> X", () => {
			const { document, diagnostics } = parse("[a, b]\n# note\n  >> P -> X");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(1);
		});

		it("trailing-line comment does not break continuation: [a,b] # note\\n>> P -> X", () => {
			const { document, diagnostics } = parse("[a, b] # note\n  >> P -> X");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(1);
		});

		it("forbid trailing operator: A >>\\n P -> B is P006 (no process after >>)", () => {
			expect(errorCodes("A >>\n P -> B")).toContain("P006");
		});

		it("forbid trailing arrow: A >> P ->\\n B is P007 (no artifact after ->)", () => {
			expect(errorCodes("A >> P ->\n B")).toContain("P007");
		});

		it("semicolon separates node-decls: A; B are two valid node-decls", () => {
			const { document, diagnostics } = parse("A; B");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(2);
			expect(document.statements[0]?.type).toBe("node-decl");
			expect(document.statements[1]?.type).toBe("node-decl");
		});

		it("blank line + comment + statement: terminator wins", () => {
			// A comment cannot re-open a statement the blank line already ended,
			// so this fails exactly as the comment-less form does.
			const codes = errorCodes("[a, b]\n\n# note\n  >> P -> X");
			expect(codes).toContain("P005");
			expect(codes).toContain("P001");
		});
	});

	describe("node-decl", () => {
		it("single standalone ID → node-decl", () => {
			const { document, diagnostics } = parse("A");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(1);
			const stmt = document.statements[0] as NodeDeclStatement;
			expect(stmt.type).toBe("node-decl");
			expect(stmt.id.value).toBe("A");
		});

		it("multiple node-decls on separate lines", () => {
			const { document, diagnostics } = parse("A\nB\nC");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(3);
			expect(document.statements.every((s) => s.type === "node-decl")).toBe(
				true,
			);
		});

		it("node-decl mixed with edges", () => {
			const { document, diagnostics } = parse("isolated\nA >> P -> B");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(2);
			expect(document.statements[0]?.type).toBe("node-decl");
			expect(document.statements[1]?.type).toBe("chain");
		});

		it("node-decl with comment after", () => {
			const { document, diagnostics } = parse("A # comment");
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			expect(document.statements).toHaveLength(1);
			expect(document.statements[0]?.type).toBe("node-decl");
		});

		it("quoted ID as node-decl", () => {
			const { document, diagnostics } = parse('"isolated node"');
			expect(diagnostics.filter((d) => d.severity === "error")).toHaveLength(0);
			const stmt = document.statements[0] as NodeDeclStatement;
			expect(stmt.type).toBe("node-decl");
			expect(stmt.id.value).toBe("isolated node");
		});
	});
});
