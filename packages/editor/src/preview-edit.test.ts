import { expect, it } from "vitest";
import { analyzeSnapshot } from "./document.js";
import { applyPreviewEdit } from "./preview-edit.js";

it.each([
	["q", "b", "a >> p -> b\nc >> q -> d\n"],
	["b", "q", "a >> p -> b\nc >> q -> d\n"],
	["b", "new_process", "a >> p -> b\n"],
	["r", "b", "a >> p -> b\na >> q -> b\na >> r -> d\n"],
	[
		"my process",
		"my result",
		'a >> p -> "my result"\nc >> "my process" -> d\n',
	],
])("refuses another producer from %s to %s without returning an edit", (nodeId, otherId, source) => {
	const result = applyPreviewEdit(source, {
		type: "addConnector",
		nodeId,
		otherId,
		source,
		connector: "->",
	});
	expect(result).toEqual({
		ok: false,
		message: expect.stringContaining("already produced by"),
	});
});

it.each([
	">>",
	">>?",
	"->",
] as const)("allows unrelated %s edits despite an existing V001", (connector) => {
	const source = "a >> p -> b\na >> q -> b\na >> r -> d\n";
	const result = applyPreviewEdit(source, {
		type: "addConnector",
		nodeId: "r",
		otherId: "new_artifact",
		source,
		connector,
	});
	expect(result.ok).toBe(true);
});

it("checks the current authored source even when a newly produced artifact was previously free", () => {
	const old = "a >> p\nc >> q\nb\n";
	const current = `${old}p -> b\n`;
	expect(
		applyPreviewEdit(current, {
			type: "addConnector",
			nodeId: "q",
			otherId: "b",
			source: old,
			connector: "->",
		}).ok,
	).toBe(false);
	expect(
		applyPreviewEdit(current, {
			type: "addConnector",
			nodeId: "q",
			otherId: "b",
			source: current,
			connector: "->",
		}),
	).toEqual({ ok: false, message: expect.stringContaining("p") });
});

it("creates a definition through the CST, retaining authored body and selecting its label", () => {
	const source = "---\r\ntitle: 'Keep' # comment\r\n---\r\na >> p -> b\r\n";
	const result = applyPreviewEdit(source, {
		type: "createDefinition",
		nodeId: "b",
		source,
	});
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	expect(result.source).toContain("title: 'Keep' # comment\r\n");
	expect(result.source.endsWith("a >> p -> b\r\n")).toBe(true);
	expect(result.selection).toBeDefined();
	expect(result.source).toContain('label: ""');
	const caret = result.selection!.start;
	expect(result.selection!.end).toEqual(caret);
	expect(result.source.slice(caret.offset - 1, caret.offset + 1)).toBe('""');
	expect(result.needsCriteria).toBe(true);
});

it("refuses stale, existing, unknown, and malformed definition requests", () => {
	const source = "a >> p -> b\n";
	expect(
		applyPreviewEdit(`${source}c\n`, {
			type: "createDefinition",
			nodeId: "b",
			source,
		}).ok,
	).toBe(false);
	expect(
		applyPreviewEdit(source, {
			type: "createDefinition",
			nodeId: "ghost",
			source,
		}).ok,
	).toBe(false);
	const first = applyPreviewEdit(source, {
		type: "createDefinition",
		nodeId: "b",
		source,
	});
	if (!first.ok) throw new Error("Expected initial insertion");
	expect(
		applyPreviewEdit(first.source, {
			type: "createDefinition",
			nodeId: "b",
			source: first.source,
		}).ok,
	).toBe(false);
	const broken = "---\nartifact: [\n---\na >> p\n";
	expect(
		applyPreviewEdit(broken, {
			type: "createDefinition",
			nodeId: "a",
			source: broken,
		}).ok,
	).toBe(false);
});

it.each([
	["a", "->", "q", "q -> a"],
	["a", ">>", "q", "a >> q"],
	["a", ">>?", "q", "a >>? q"],
	["p", "->", "c", "p -> c"],
	["p", ">>", "c", "c >> p"],
])("adds the semantic connector %s %s %s", (nodeId, connector, otherId, edge) => {
	const source = "a >> p -> b\n";
	const result = applyPreviewEdit(source, {
		type: "addConnector",
		nodeId,
		source,
		connector: connector as ">>" | ">>?" | "->",
		otherId,
	});
	expect(result.ok).toBe(true);
	if (result.ok) expect(result.source).toContain(edge);
});

it("rejects duplicate edges, incompatible kinds, self and invalid IDs", () => {
	const source = "a >> p -> b\n";
	for (const otherId of ["p", "a", "b", "wrong!"]) {
		expect(
			applyPreviewEdit(source, {
				type: "addConnector",
				nodeId: "a",
				source,
				connector: ">>",
				otherId,
			}).ok,
		).toBe(false);
	}
});

it.each([
	['"my input" >> p -> b\n', "my input", "q"],
	['"my result" >> q -> c\na >> p -> b\n', "p", "my result"],
])("connects existing semantic quoted IDs in %s", (source, nodeId, otherId) => {
	const result = applyPreviewEdit(source, {
		type: "addConnector",
		nodeId,
		source,
		connector: ">>",
		otherId,
	});
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	const model = analyzeSnapshot(result.source);
	expect(model.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
	expect([...model.nodeKinds.keys()].sort()).toEqual(
		[...new Set([...analyzeSnapshot(source).nodeKinds.keys(), otherId])].sort(),
	);
});

it("creates a prototype-named node declared only in the body", () => {
	const source = "---\nartifact: {}\n---\nconstructor >> p -> b\n";
	const result = applyPreviewEdit(source, {
		type: "createDefinition",
		nodeId: "constructor",
		source,
	});
	expect(result.ok).toBe(true);
	if (result.ok)
		expect(
			Object.hasOwn(
				analyzeSnapshot(result.source).frontmatter!.artifact!,
				"constructor",
			),
		).toBe(true);
});

it.each([
	"\n",
	"\r\n",
])("returns a local edit and insertion caret with %j line endings", (eol) => {
	const source = [
		"first >> task -> old",
		"a >> p -> b",
		"last >> finish -> end",
		"",
	].join(eol);
	const result = applyPreviewEdit(source, {
		type: "addConnector",
		source,
		nodeId: "p",
		connector: "->",
		otherId: "new_result",
	});
	if (!result.ok) throw new Error(result.message);
	expect(result.edit).toBeDefined();
	const { startOffset, endOffset, text } = result.edit;
	expect(source.slice(0, startOffset) + text + source.slice(endOffset)).toBe(
		result.source,
	);
	expect(startOffset).toBeGreaterThan(source.indexOf("a >> p"));
	expect(endOffset).toBeLessThanOrEqual(source.indexOf("last >>"));
	expect(text).toContain("p -> new_result");
	expect(result.selection?.start.line).toBe(3);
	expect(result.selection?.start.column).toBe("p -> new_result".length + 1);
});

it.each([
	["a >> p", 2],
	["a >> p\r\n", 2],
	["---\nprocess: {p: {label: P}}\n---\n", 4],
] as const)("describes an exact edit for EOF and definition-only insertion: %j", (source, line) => {
	const result = applyPreviewEdit(source, {
		type: "addConnector",
		source,
		nodeId: "p",
		connector: "->",
		otherId: "new_result",
	});
	if (!result.ok) throw new Error(result.message);
	const { startOffset, endOffset, text } = result.edit;
	const edited = source.slice(0, startOffset) + text + source.slice(endOffset);
	const edge = "p -> new_result";
	expect(edited.split(/\r?\n/)[line - 1]).toBe(edge);
	const caret = {
		line,
		column: edge.length + 1,
		offset: edited.indexOf(edge) + edge.length,
	};
	expect(result.source).toBe(edited);
	expect(result.selection).toEqual({ start: caret, end: caret });
});
