import { analyzeSource } from "@pfdsl/core";
import { describe, expect, it } from "vitest";
import {
	analyzeDependencySnapshot,
	analyzeSnapshot,
	findNodeOccurrenceRanges,
	nodeIdAtSourcePosition,
	positionOfNodeId,
} from "./index.js";
import { snapshotCoordinates } from "./source-coordinates.js";

const ids = [
	["ascii", "ascii"],
	["日本語", "日本語"],
	["成果😀", '"成果😀"'],
	["𐐀node", "𐐀node"],
] as const;

describe.each(["\n", "\r\n"])("editor source coordinates with %j", (eol) => {
	describe.each([false, true])("frontmatter %s", (withFrontmatter) => {
		it.each(
			ids,
		)("selects and resolves all authored occurrences of %s", (id, token) => {
			const prefix = withFrontmatter
				? [
						"---",
						'title: "先行😀"',
						`artifact: {${token}: {}}`,
						"---",
						"",
					].join(eol)
				: "";
			const body = `"先行😀😀" >> p -> ${token}${eol}${token} >> next -> finish${eol}`;
			const source = prefix + body;
			const model = analyzeSnapshot(source);
			const ranges = findNodeOccurrenceRanges(model, source, id);
			expect(ranges.map(({ start }) => start.line)).toEqual(
				withFrontmatter ? [3, 5, 6] : [1, 2],
			);
			for (const range of ranges) {
				expect(source.slice(range.start.offset, range.end.offset)).toBe(token);
				const line = source.split("\n")[range.start.line - 1]!;
				expect(line.slice(range.start.column - 1, range.end.column - 1)).toBe(
					token,
				);
				expect(
					nodeIdAtSourcePosition(model, source, {
						line: range.start.line - 1,
						character: range.end.column - 1,
					}),
				).toBe(id);
			}
			const bodyLine = withFrontmatter ? 4 : 0;
			expect(positionOfNodeId(model.document.statements, id)).toEqual({
				line: bodyLine,
				column: source.split("\n")[bodyLine]!.indexOf(token),
			});
		});

		it.each([
			['"先行😀😀" >> p -> @', "L002", "@"],
			['["先行😀😀", ] >> p', "P003", "]"],
		])("maps the %s diagnostic to the exact offending source span", (body, code, token) => {
			const prefix = withFrontmatter
				? ["---", "title: Keep", "---", ""].join(eol)
				: "";
			const source = prefix + body + eol;
			const diagnostic = analyzeSnapshot(source).diagnostics.find(
				(d) => d.code === code,
			)!;
			expect(diagnostic).toBeDefined();
			expect(
				source.slice(
					diagnostic.range.start.offset,
					diagnostic.range.end.offset,
				),
			).toBe(token);
			const line = source.split("\n")[diagnostic.range.start.line - 1]!;
			expect(
				line.slice(
					diagnostic.range.start.column - 1,
					diagnostic.range.end.column - 1,
				),
			).toBe(token);
		});
	});

	it("points pipeline status warnings to the authored declaration", () => {
		const source = [
			"---",
			"type: pipeline",
			'artifact: {"成果😀": {status: done}}',
			"---",
			'"成果😀" >> p -> "成果😀"',
			"",
		].join(eol);
		const declaration = '"成果😀"';
		const offset = source.indexOf(declaration);
		const declarationRange = {
			start: { line: 3, column: 12, offset },
			end: {
				line: 3,
				column: 12 + declaration.length,
				offset: offset + declaration.length,
			},
		};
		const model = analyzeSnapshot(source);
		expect(
			model.sourceMap.declarations.find((d) => d.id === "成果😀")?.range,
		).toEqual(declarationRange);
		expect(model.diagnostics.find((d) => d.code === "W007")?.range).toEqual(
			declarationRange,
		);
	});
});

it("retains raw YAML dependency coordinates after removing only the wrapper", () => {
	const source = 'title: "先行😀"\ngroup: {g: {parent: 2}}\n';
	const diagnostic = analyzeDependencySnapshot(
		"/project/preset.yaml",
		source,
	).diagnostics.find((d) => d.code === "FM004")!;
	expect(
		source.slice(diagnostic.range.start.offset, diagnostic.range.end.offset),
	).toBe("2");
	expect(diagnostic.range.start.line).toBe(2);
});

it.each([
	"\n",
	"\r\n",
])("adapts every statement and expression endpoint without mutating core (%j)", (eol) => {
	const prefix = ["---", "title: Keep", "---", ""].join(eol);
	const body = [
		'["成果😀", 日本語] >> p -> "次😀" >> q',
		'"成果😀" >> p',
		'"成果😀" >>? p',
		'p -> "成果😀"',
		'"成果😀"',
		"",
	].join(eol);
	const source = prefix + body;
	const raw = analyzeSource(source);
	const before = structuredClone(raw.document);
	const model = snapshotCoordinates(raw, source);
	expect(model.document.statements.map((s) => s.type)).toEqual([
		"chain",
		"input-edge",
		"feedback-edge",
		"output-edge",
		"node-decl",
	]);
	function assertEndpoints(value: unknown) {
		if (Array.isArray(value)) {
			for (const child of value) assertEndpoints(child);
		} else if (value && typeof value === "object") {
			if ("offset" in value && "line" in value && "column" in value) {
				const position = value as {
					offset: number;
					line: number;
					column: number;
				};
				const previous = source.slice(0, position.offset).split("\n");
				expect(position.line).toBe(previous.length);
				expect(position.column).toBe(previous.at(-1)!.length + 1);
			} else {
				for (const child of Object.values(value)) assertEndpoints(child);
			}
		}
	}
	assertEndpoints(model.document);
	expect(raw.document).toEqual(before);
	expect(raw.document.statements[0]!.start.offset).toBe(0);
});

it.each([
	"\n",
	"\r\n",
])("adapts the V036 edge range to full-source UTF-16 coordinates (%j)", (eol) => {
	const prefix = ["---", "title: Keep", "---", ""].join(eol);
	const body = ['"成果😀" >> p -> b', '"成果😀" >>? p', ""].join(eol);
	const source = prefix + body;
	const diagnostic = analyzeSnapshot(source).diagnostics.find(
		(d) => d.code === "V036",
	)!;
	const start = source.indexOf('"成果😀" >>? p');
	const end = start + '"成果😀" >>? p'.length;
	expect(diagnostic.range).toEqual({
		start: { line: 5, column: 1, offset: start },
		end: { line: 5, column: '"成果😀" >>? p'.length + 1, offset: end },
	});
});

describe.each(["\n", "\r\n"])("located graph diagnostics with %j", (eol) => {
	const prefix = ["---", "process:", "  orphan: { label: O }", "---", ""].join(
		eol,
	);
	const body = [
		'"成果😀" >> p -> b',
		"b >> q -> c",
		"c >> r -> b",
		"s -> d",
		"d >> t",
		"x >>? w -> y",
		"e >> u -> f",
		"e >>? u",
		"",
	].join(eol);
	const source = prefix + body;
	const diagnostics = analyzeSnapshot(source).diagnostics;

	it("highlights the edge, node or declaration responsible for each diagnostic", () => {
		for (const [code, line, column, token] of [
			["V001", 7, 6, "r -> b"],
			["V002", 8, 1, "s"],
			["V003", 9, 6, "t"],
			["V010", 7, 6, "r -> b"],
			["W008", 10, 7, "w"],
			["V036", 12, 1, "e >>? u"],
			["V020", 3, 3, "orphan"],
		] as const) {
			const matches = diagnostics.filter((d) => d.code === code);
			expect(matches, code).toHaveLength(1);
			const { start, end } = matches[0]!.range;
			expect([start.line, start.column, end.line, end.column], code).toEqual([
				line,
				column,
				line,
				column + token.length,
			]);
			expect(source.slice(start.offset, end.offset), code).toBe(token);
		}
	});

	it("leaves a graph diagnostic that fell back to the document start unconverted", () => {
		const model = analyzeSource(source);
		const zero = {
			start: { line: 1, column: 1, offset: 0 },
			end: { line: 1, column: 1, offset: 0 },
		};
		const fallback = { ...model.diagnostics[0]!, code: "V010", range: zero };
		const adapted = snapshotCoordinates(
			{ ...model, diagnostics: [fallback] },
			source,
		);
		expect(adapted.diagnostics[0]!.range).toEqual(zero);
	});
});
