import { describe, expect, it } from "vitest";
import { analyze } from "./index.js";
import {
	buildPresentationChain,
	buildProducedConsumed,
	collectExtendsRefs,
	collectSubflowRefs,
	computeOpenInputs,
	computeTerminals,
	isUrlLike,
	loadExtendsChain,
	loadSubflowGraph,
	parentBoundaryArtifacts,
	resolveEffectiveFrontmatter,
	resolveLoadedPresentation,
	resolvePresentation,
	resolveRefPath,
	subflowBoundaryDiagnostics,
	validatePresetKeys,
	validateSubflowBoundary,
	wrapPresetSource,
} from "./multifile.js";
import type { Frontmatter } from "./types/frontmatter.js";
import type { NormalizedEdge } from "./types/index.js";

type FakeDoc = { frontmatter: Frontmatter | null };

/**
 * Where a loader diagnostic points: its `file`, or "<entry>" when the key is
 * absent. A key present with an undefined value is neither, so it shows up as
 * `undefined` and fails the comparison.
 */
function fileOf(d: { file?: string }): string | undefined {
	return Object.hasOwn(d, "file") ? d.file : "<entry>";
}

function makeLoad(docs: Record<string, FakeDoc>) {
	return (path: string): FakeDoc | null => docs[path] ?? null;
}

/** A loader that also records how many times each path was asked for. */
function makeCountingLoad(docs: Record<string, FakeDoc>) {
	const calls = new Map<string, number>();
	const load = (path: string): FakeDoc | null => {
		calls.set(path, (calls.get(path) ?? 0) + 1);
		return docs[path] ?? null;
	};
	return { load, calls };
}

describe("collectExtendsRefs", () => {
	it("returns [] when no extends key is present", () => {
		expect(collectExtendsRefs({})).toEqual([]);
	});

	it("wraps a single string extends in an array", () => {
		expect(collectExtendsRefs({ extends: "./a.yaml" })).toEqual(["./a.yaml"]);
	});

	it("returns array extends in declaration order", () => {
		expect(collectExtendsRefs({ extends: ["./a.yaml", "./b.yaml"] })).toEqual([
			"./a.yaml",
			"./b.yaml",
		]);
	});
});

describe("collectSubflowRefs", () => {
	it("returns [] when no process declares subflow", () => {
		expect(collectSubflowRefs({ process: { p: { label: "x" } } })).toEqual([]);
	});

	it("returns {process, ref} for each subflow process", () => {
		expect(
			collectSubflowRefs({
				process: {
					a: { subflow: "./a_sub.pfdsl" },
					b: { label: "no subflow" },
					c: { subflow: "./c_sub.pfdsl" },
				},
			}),
		).toEqual([
			{ process: "a", ref: "./a_sub.pfdsl" },
			{ process: "c", ref: "./c_sub.pfdsl" },
		]);
	});
});

describe("resolveRefPath", () => {
	it("resolves a ./ relative ref against the containing file's directory", () => {
		expect(resolveRefPath("/proj/a/main.pfdsl", "./sub.pfdsl")).toEqual({
			ok: true,
			path: "/proj/a/sub.pfdsl",
		});
	});

	it("resolves a ../ parent-relative ref", () => {
		expect(resolveRefPath("/proj/a/main.pfdsl", "../b/sub.pfdsl")).toEqual({
			ok: true,
			path: "/proj/b/sub.pfdsl",
		});
	});

	it.each([
		["a drive-qualified path", "C:\\share\\x.pfdsl"],
		["a forward-slash drive path", "d:/share/x.pfdsl"],
		["a UNC share", "\\\\server\\share\\x.pfdsl"],
	])("rejects %s as absolute ([[SPEC_interfile_references]])", (_label, ref) => {
		expect(resolveRefPath("/proj/a/main.pfdsl", ref)).toEqual({
			ok: false,
			reason: "absolute",
		});
	});

	it("rejects an absolute path ([[SPEC_interfile_references]])", () => {
		expect(resolveRefPath("/proj/a/main.pfdsl", "/abs/x.pfdsl")).toEqual({
			ok: false,
			reason: "absolute",
		});
	});

	it("rejects a URL ([[SPEC_interfile_references]])", () => {
		expect(resolveRefPath("/proj/a/main.pfdsl", "https://x/y.pfdsl")).toEqual({
			ok: false,
			reason: "url",
		});
	});
});

describe("isUrlLike", () => {
	it("is true for a value containing '://'", () => {
		expect(isUrlLike("https://example.com/x")).toBe(true);
	});

	it("is true for a relative-looking value that still contains '://'", () => {
		expect(isUrlLike("git+ssh://host/repo")).toBe(true);
	});

	it("is false for a plain relative path", () => {
		expect(isUrlLike("./sub.pfdsl")).toBe(false);
	});

	it("is false for an absolute filesystem path", () => {
		expect(isUrlLike("/abs/x.pfdsl")).toBe(false);
	});
});

describe("loadSubflowGraph", () => {
	// resolveRefPath is unit-tested directly, but the wiring around this call —
	// the V021 code, the message, and the `continue` that keeps the load going —
	// was reached only through extends:, never through subflow: (#638).
	it.each([
		["an absolute path", "/abs/child.pfdsl", "absolute"],
		["a drive-qualified path", "C:\\abs\\child.pfdsl", "absolute"],
		["a UNC share", "\\\\server\\share\\child.pfdsl", "absolute"],
		["a URL", "https://example.com/child.pfdsl", "url"],
	])("reports %s in subflow: as V021 and keeps loading", (_name, ref, reason) => {
		const docs = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: {
					process: {
						P1: { subflow: ref },
						P2: { subflow: "./ok.pfdsl" },
					},
				},
			},
			"/p/ok.pfdsl": { frontmatter: {} },
		});
		const result = loadSubflowGraph("/p/main.pfdsl", docs);
		const v021 = result.diagnostics.filter((d) => d.code === "V021");
		expect(v021).toHaveLength(1);
		expect(v021[0]?.message).toContain(reason);
		expect(v021[0]?.message).toContain(ref);
		// The good sibling still loaded: the bad ref is skipped, not fatal.
		expect(result.docs.has("/p/ok.pfdsl")).toBe(true);
	});

	it("loads the entry and its subflow children", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: { process: { P: { subflow: "./child.pfdsl" } } },
			},
			"/p/child.pfdsl": { frontmatter: {} },
		});
		const result = loadSubflowGraph("/p/main.pfdsl", docs);
		expect([...result.docs.keys()].sort()).toEqual([
			"/p/child.pfdsl",
			"/p/main.pfdsl",
		]);
		expect(result.diagnostics).toEqual([]);
	});

	it("reports a missing subflow path as an error ([[SPEC_subflow_boundary_constraint]])", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: { process: { P: { subflow: "./gone.pfdsl" } } },
			},
		});
		const result = loadSubflowGraph("/p/main.pfdsl", docs);
		expect(result.diagnostics).toHaveLength(1);
		expect(result.diagnostics[0]).toMatchObject({
			severity: "error",
			code: "V021",
		});
	});

	it("reports a self-referential subflow as a cycle error ([[SPEC_subflow_boundary_constraint]])", () => {
		const docs = makeLoad({
			"/p/self.pfdsl": {
				frontmatter: { process: { P: { subflow: "./self.pfdsl" } } },
			},
		});
		const result = loadSubflowGraph("/p/self.pfdsl", docs);
		expect(result.diagnostics.some((d) => d.code === "V022")).toBe(true);
	});

	// the diagnostic code table: one diagnostic per independent cycle, never just the first.
	it("reports both disjoint subflow cycles, not only the first", () => {
		const docs = makeLoad({
			"/p/a.pfdsl": {
				frontmatter: {
					process: { P: { subflow: "./b.pfdsl" }, Q: { subflow: "./c.pfdsl" } },
				},
			},
			"/p/b.pfdsl": {
				frontmatter: { process: { R: { subflow: "./a.pfdsl" } } },
			},
			"/p/c.pfdsl": {
				frontmatter: { process: { S: { subflow: "./a.pfdsl" } } },
			},
		});
		const result = loadSubflowGraph("/p/a.pfdsl", docs);
		expect(result.diagnostics.filter((d) => d.code === "V022")).toHaveLength(2);
	});

	// A diagnostic without `file` belongs to the loader's entry, the same
	// convention subflowBoundaryDiagnostics uses for its boundary diagnostics.
	it("leaves `file` off the entry's own diagnostics and names the nested file for the rest", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: {
					process: {
						A: { subflow: "./gone.pfdsl" },
						B: { subflow: "/abs/b.pfdsl" },
						C: { subflow: "./child.pfdsl" },
					},
				},
			},
			"/p/child.pfdsl": {
				frontmatter: {
					process: {
						D: { subflow: "./child-gone.pfdsl" },
						E: { subflow: "https://example.com/e.pfdsl" },
					},
				},
			},
		});
		const { diagnostics } = loadSubflowGraph("/p/main.pfdsl", docs);
		expect(diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V021", "<entry>"],
			["V021", "<entry>"],
			["V021", "/p/child.pfdsl"],
			["V021", "/p/child.pfdsl"],
		]);
	});

	// One report per (referencing file, missing path): the message names no
	// process, so a second one from the same file would be an identical line,
	// while a different file's reference is a different thing to fix.
	it("reports a missing child once per referencing file and still loads it once", () => {
		const { load, calls } = makeCountingLoad({
			"/p/main.pfdsl": {
				frontmatter: {
					process: {
						P: { subflow: "./a.pfdsl" },
						Q: { subflow: "./b.pfdsl" },
						R: { subflow: "./x.pfdsl" },
					},
				},
			},
			"/p/a.pfdsl": {
				frontmatter: { process: { S: { subflow: "./x.pfdsl" } } },
			},
			"/p/b.pfdsl": {
				frontmatter: { process: { T: { subflow: "./x.pfdsl" } } },
			},
		});
		const { diagnostics } = loadSubflowGraph("/p/main.pfdsl", load);
		expect(diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V021", "/p/a.pfdsl"],
			["V021", "/p/b.pfdsl"],
			["V021", "<entry>"],
		]);
		expect(calls.get("/p/x.pfdsl")).toBe(1);
	});

	it("reports a missing child once when one file's processes all point at it", () => {
		const { load, calls } = makeCountingLoad({
			"/p/main.pfdsl": {
				frontmatter: {
					process: {
						P: { subflow: "./x.pfdsl" },
						Q: { subflow: "./x.pfdsl" },
					},
				},
			},
		});
		const { diagnostics } = loadSubflowGraph("/p/main.pfdsl", load);
		expect(diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V021", "<entry>"],
		]);
		expect(calls.get("/p/x.pfdsl")).toBe(1);
	});

	it("leaves `file` off a cycle the entry closes itself, and names the nested file that closes one", () => {
		const self = loadSubflowGraph(
			"/p/self.pfdsl",
			makeLoad({
				"/p/self.pfdsl": {
					frontmatter: { process: { P: { subflow: "./self.pfdsl" } } },
				},
			}),
		);
		expect(self.diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V022", "<entry>"],
		]);
		const hop = loadSubflowGraph(
			"/p/a.pfdsl",
			makeLoad({
				"/p/a.pfdsl": {
					frontmatter: { process: { P: { subflow: "./b.pfdsl" } } },
				},
				"/p/b.pfdsl": {
					frontmatter: { process: { Q: { subflow: "./a.pfdsl" } } },
				},
			}),
		);
		expect(hop.diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V022", "/p/b.pfdsl"],
		]);
	});

	it("reports a multi-hop subflow cycle (a->b->c->a) ([[SPEC_subflow_boundary_constraint]])", () => {
		const docs = makeLoad({
			"/p/a.pfdsl": {
				frontmatter: { process: { P: { subflow: "./b.pfdsl" } } },
			},
			"/p/b.pfdsl": {
				frontmatter: { process: { Q: { subflow: "./c.pfdsl" } } },
			},
			"/p/c.pfdsl": {
				frontmatter: { process: { R: { subflow: "./a.pfdsl" } } },
			},
		});
		const result = loadSubflowGraph("/p/a.pfdsl", docs);
		expect(result.diagnostics.some((d) => d.code === "V022")).toBe(true);
	});
});

// ---------------------------------------------------------------------------
// buildProducedConsumed
// ---------------------------------------------------------------------------

describe("buildProducedConsumed", () => {
	it("output edges populate produced, input edges populate consumed", () => {
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
		];
		expect(buildProducedConsumed(edges)).toEqual({
			produced: new Set(["b"]),
			consumed: new Set(["a"]),
		});
	});

	it("feedback edges are ignored on both sides", () => {
		const edges: NormalizedEdge[] = [
			{ kind: "feedback", artifact: "x", process: "P" },
		];
		expect(buildProducedConsumed(edges)).toEqual({
			produced: new Set(),
			consumed: new Set(),
		});
	});

	it("empty edges produce empty sets", () => {
		expect(buildProducedConsumed([])).toEqual({
			produced: new Set(),
			consumed: new Set(),
		});
	});
});

// ---------------------------------------------------------------------------
// computeOpenInputs
// ---------------------------------------------------------------------------

describe("computeOpenInputs", () => {
	it("single chain a >> P -> b >> Q -> c: open input is {a}", () => {
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
			{ kind: "input", artifact: "b", process: "Q" },
			{ kind: "output", process: "Q", artifact: "c" },
		];
		expect(computeOpenInputs(edges)).toEqual(new Set(["a"]));
	});

	it("feedback b >>? P does not make b an open input when b is produced", () => {
		// a >> P -> b; b >>? P
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
			{ kind: "feedback", artifact: "b", process: "P" },
		];
		// b has a producing output edge, so b is NOT open input
		expect(computeOpenInputs(edges)).toEqual(new Set(["a"]));
	});

	it("artifact with no producer consumed ONLY by feedback is NOT an open input ([[SPEC_subflow_expansion]] symmetric feedback exclusion)", () => {
		// x >>? P  (x has no producer and only a feedback consumer)
		// x is a cross-cutting loop element, not part of the boundary contract
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
			{ kind: "feedback", artifact: "x", process: "P" },
		];
		expect(computeOpenInputs(edges)).toEqual(new Set(["a"]));
	});

	it("artifact with no producer consumed by both >> and >>? IS an open input", () => {
		// a >> P; a >>? Q  (a has a normal consumer, so it stays in the boundary)
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
			{ kind: "feedback", artifact: "a", process: "Q" },
			{ kind: "input", artifact: "b", process: "Q" },
			{ kind: "output", process: "Q", artifact: "c" },
		];
		expect(computeOpenInputs(edges)).toEqual(new Set(["a"]));
	});

	it("empty edges produce empty open inputs", () => {
		expect(computeOpenInputs([])).toEqual(new Set());
	});
});

// ---------------------------------------------------------------------------
// computeTerminals
// ---------------------------------------------------------------------------

describe("computeTerminals", () => {
	it("a >> P -> b: terminal is {b} (b not consumed)", () => {
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
		];
		expect(computeTerminals(edges)).toEqual(new Set(["b"]));
	});

	it("a >> P -> b; b >>? P: b is consumed by feedback so terminals = {}", () => {
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
			{ kind: "feedback", artifact: "b", process: "P" },
		];
		expect(computeTerminals(edges)).toEqual(new Set());
	});

	it("a >> P -> b; b >> Q -> c: terminal is {c}", () => {
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
			{ kind: "input", artifact: "b", process: "Q" },
			{ kind: "output", process: "Q", artifact: "c" },
		];
		expect(computeTerminals(edges)).toEqual(new Set(["c"]));
	});

	it("empty edges produce empty terminals", () => {
		expect(computeTerminals([])).toEqual(new Set());
	});
});

// ---------------------------------------------------------------------------
// validateSubflowBoundary
// ---------------------------------------------------------------------------

describe("validateSubflowBoundary", () => {
	it("G1 — happy path: matching names, no boundary map → no errors", () => {
		const diags = validateSubflowBoundary({
			processId: "fulfill",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: {},
			childOpenInputs: new Set(["order"]),
			childTerminals: new Set(["shipment"]),
		});
		expect(diags).toHaveLength(0);
	});

	it("G2 — name mismatch without boundary map → V034 error", () => {
		const diags = validateSubflowBoundary({
			processId: "fulfill",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: {},
			childOpenInputs: new Set(["incoming_order"]),
			childTerminals: new Set(["outgoing_parcel"]),
		});
		expect(diags.some((d) => d.code === "V034")).toBe(true);
	});

	it("V034 input-side message shows only the diff, not full sets", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: {},
			childOpenInputs: new Set(["issues", "order"]),
			childTerminals: new Set(["shipment"]),
		});
		const d = diags.find((d) => d.code === "V034");
		expect(d?.message).toBe(
			"subflow boundary mismatch on process 'P': missing in parent inputs: [\"issues\"]",
		);
	});

	it("V034 output-side message shows only the diff, not full sets", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment", "invoice"]),
			boundaryMap: {},
			childOpenInputs: new Set(["order"]),
			childTerminals: new Set(["shipment"]),
		});
		const d = diags.find((d) => d.code === "V034");
		expect(d?.message).toBe(
			"subflow boundary mismatch on process 'P': extra in parent outputs: [\"invoice\"]",
		);
	});

	it("V034 message shows both missing and extra when both sides differ", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order", "invoice"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: {},
			childOpenInputs: new Set(["order", "issues"]),
			childTerminals: new Set(["shipment"]),
		});
		const d = diags.find((d) => d.code === "V034");
		expect(d?.message).toBe(
			'subflow boundary mismatch on process \'P\': missing in parent inputs: ["issues"]; extra in parent inputs: ["invoice"]',
		);
	});

	it("M0 — happy path with boundary map → no errors", () => {
		const diags = validateSubflowBoundary({
			processId: "fulfill",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: { order: "incoming_order", shipment: "outgoing_parcel" },
			childOpenInputs: new Set(["incoming_order"]),
			childTerminals: new Set(["outgoing_parcel"]),
		});
		expect(diags).toHaveLength(0);
	});

	it("M4 — non-injective boundary map (two parent IDs map to same child ID) → V032", () => {
		// parent inputs {a, b}, parent outputs {}: both a->b and b->b (identity) collide on child 'b'
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["a", "b"]),
			parentOutputs: new Set([]),
			boundaryMap: { a: "b" }, // a maps to 'b'; identity maps b to 'b' too → collision
			childOpenInputs: new Set(["b", "c"]),
			childTerminals: new Set([]),
		});
		expect(diags.some((d) => d.code === "V032")).toBe(true);
	});

	// [[SPEC_subflow_boundary_constraint]] assigns non-injectivity to V032 and a non-surjective effective
	// map to V034 (#1599). Pinning the whole code list fixes which code each
	// condition gets, and that V032 suppresses the V034 its collision causes.
	it("M4b — non-injective map that also leaves a child ID unmapped → V032 alone", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["a", "b"]),
			parentOutputs: new Set([]),
			boundaryMap: { a: "b" },
			childOpenInputs: new Set(["b", "c"]),
			childTerminals: new Set([]),
		});
		expect(diags.map((d) => d.code)).toEqual(["V032"]);
	});

	it("M6 — injective but non-surjective map (a child open input left unmapped) → V034 alone", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["in"]),
			parentOutputs: new Set(["out"]),
			boundaryMap: { in: "x" },
			childOpenInputs: new Set(["x", "y"]),
			childTerminals: new Set(["out"]),
		});
		expect(diags.map((d) => d.code)).toEqual(["V034"]);
	});

	it("M7 — unmapped parent ID whose identity target is not a child boundary → V034 alone, not V030", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["in", "extra"]),
			parentOutputs: new Set(["out"]),
			boundaryMap: { in: "x" },
			childOpenInputs: new Set(["x"]),
			childTerminals: new Set(["out"]),
		});
		expect(diags.map((d) => d.code)).toEqual(["V034"]);
	});

	it("M5 — dangling key in boundary map → V030", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set([]),
			boundaryMap: { nonexistent: "order" },
			childOpenInputs: new Set(["order"]),
			childTerminals: new Set([]),
		});
		expect(diags.some((d) => d.code === "V030")).toBe(true);
	});

	// The two early returns in validateSubflowBoundary exist to stop a broken
	// map from also reporting the bijection mismatch it causes. Asserting the
	// whole code list is what makes those guards testable: with either one
	// removed, a V034 joins the set below (#609).
	it("M5 — dangling value in boundary map → V030 alone, with no cascading V034", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set([]),
			boundaryMap: { order: "no_such_child_artifact" },
			childOpenInputs: new Set(["incoming_order"]),
			childTerminals: new Set([]),
		});
		expect(diags.map((d) => d.code)).toEqual(["V030"]);
	});

	it("X1 — side crossing: input mapped to terminal → V033 alone, with no cascading V034", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: { order: "outgoing_parcel", shipment: "incoming_order" },
			childOpenInputs: new Set(["incoming_order"]),
			childTerminals: new Set(["outgoing_parcel"]),
		});
		expect(diags.map((d) => d.code)).toEqual(["V033", "V033"]);
	});

	it("X1b — side crossing through the identity map, with no `boundary:` at all → V033 alone, with no V034", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["a"]),
			parentOutputs: new Set(["out"]),
			boundaryMap: {},
			childOpenInputs: new Set(["x"]),
			childTerminals: new Set(["a", "out"]),
		});
		expect(diags.map((d) => d.code)).toEqual(["V033"]);
	});

	// With no `boundary:` entry for the ID, the side crossing comes from the
	// identity map; "boundary maps" would send the reader looking for a map
	// entry that does not exist.
	it("V033 message names the identity match when the ID has no boundary: entry", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["a"]),
			parentOutputs: new Set(["b"]),
			boundaryMap: {},
			childOpenInputs: new Set(["b"]),
			childTerminals: new Set(["a"]),
		});
		expect(diags.map((d) => d.message)).toEqual([
			"input 'a' has no boundary: entry and matches child terminal 'a' by identity (side mismatch) on process 'P'",
			"output 'b' has no boundary: entry and matches child open input 'b' by identity (side mismatch) on process 'P'",
		]);
	});

	it("V033 message keeps naming the map when an explicit boundary: entry crosses sides", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: { order: "outgoing_parcel", shipment: "incoming_order" },
			childOpenInputs: new Set(["incoming_order"]),
			childTerminals: new Set(["outgoing_parcel"]),
		});
		expect(diags.map((d) => d.message)).toEqual([
			"boundary maps input 'order' to terminal 'outgoing_parcel' (side mismatch) on process 'P'",
			"boundary maps output 'shipment' to open input 'incoming_order' (side mismatch) on process 'P'",
		]);
	});

	// An ID that names an Object.prototype member has no map entry: the
	// effective map must not read the inherited function.
	it("identity-maps a boundary ID named like an Object.prototype member", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["constructor"]),
			parentOutputs: new Set(["toString"]),
			boundaryMap: {},
			childOpenInputs: new Set(["constructor"]),
			childTerminals: new Set(["toString"]),
		});
		expect(diags).toEqual([]);
	});

	it("X4 — swap map (parent 'a'→child 'b', parent 'b'→child 'a') → no errors", () => {
		// The names cross, but each side stays on its own side: parent input 'a'
		// maps to child open input 'b', parent output 'b' to child terminal 'a'.
		// Both mappings are bijective within their side, so this is legal.
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["a"]),
			parentOutputs: new Set(["b"]),
			boundaryMap: { a: "b", b: "a" },
			childOpenInputs: new Set(["b"]),
			childTerminals: new Set(["a"]),
		});
		expect(diags).toHaveLength(0);
	});

	it("X5 — rename + internal split → no errors", () => {
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["order"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: { order: "in", shipment: "out" },
			childOpenInputs: new Set(["in"]),
			childTerminals: new Set(["out"]),
		});
		expect(diags).toHaveLength(0);
	});

	it("feedback-aware terminal: b feedback-consumed → NOT terminal → both sides empty → no errors", () => {
		// child: a >> P -> b; b >>? P → childOpenInputs = {a}, childTerminals = {}
		// parent inputs {a}, parent outputs {}
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["a"]),
			parentOutputs: new Set([]),
			boundaryMap: {},
			childOpenInputs: new Set(["a"]),
			childTerminals: new Set([]),
		});
		expect(diags).toHaveLength(0);
	});

	it("feedback-aware: parent has output but child has no terminals → V034", () => {
		// child: a >> P -> b; b >>? P → childTerminals = {} (b consumed by feedback)
		// parent outputs {shipment} but child terminals {} → mismatch
		const diags = validateSubflowBoundary({
			processId: "P",
			parentNormalInputs: new Set(["a"]),
			parentOutputs: new Set(["shipment"]),
			boundaryMap: {},
			childOpenInputs: new Set(["a"]),
			childTerminals: new Set([]),
		});
		expect(diags.some((d) => d.code === "V034")).toBe(true);
	});

	// Every code this function can emit is an error per the diagnostic code table — asserting that
	// over one input would only cover whichever code that input happens to
	// produce, so each code gets an input that provokes it.
	const severityCases: Array<{
		code: string;
		input: Parameters<typeof validateSubflowBoundary>[0];
	}> = [
		{
			code: "V030",
			input: {
				processId: "P",
				parentNormalInputs: new Set(["order"]),
				parentOutputs: new Set([]),
				boundaryMap: { nonexistent: "order" },
				childOpenInputs: new Set(["order"]),
				childTerminals: new Set([]),
			},
		},
		{
			code: "V032",
			input: {
				processId: "P",
				parentNormalInputs: new Set(["a", "b"]),
				parentOutputs: new Set([]),
				boundaryMap: { a: "b" },
				childOpenInputs: new Set(["b", "c"]),
				childTerminals: new Set([]),
			},
		},
		{
			code: "V033",
			input: {
				processId: "P",
				parentNormalInputs: new Set(["order"]),
				parentOutputs: new Set(["shipment"]),
				boundaryMap: {
					order: "outgoing_parcel",
					shipment: "incoming_order",
				},
				childOpenInputs: new Set(["incoming_order"]),
				childTerminals: new Set(["outgoing_parcel"]),
			},
		},
		{
			code: "V034",
			input: {
				processId: "P",
				parentNormalInputs: new Set(["order"]),
				parentOutputs: new Set([]),
				boundaryMap: {},
				childOpenInputs: new Set(["incoming_order"]),
				childTerminals: new Set([]),
			},
		},
	];

	it.each(severityCases)("$code is emitted with severity error", ({
		code,
		input,
	}) => {
		const diags = validateSubflowBoundary(input);
		const matching = diags.filter((d) => d.code === code);
		expect(matching.length).toBeGreaterThan(0);
		for (const d of matching) {
			expect(d.severity).toBe("error");
		}
	});
});

// ---------------------------------------------------------------------------
// loadExtendsChain
// ---------------------------------------------------------------------------

describe("loadExtendsChain", () => {
	it("loads entry and a single preset", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "./p.yaml" } },
			"/p/p.yaml": { frontmatter: {} },
		});
		const result = loadExtendsChain("/p/main.pfdsl", docs);
		expect([...result.docs.keys()].sort()).toEqual([
			"/p/main.pfdsl",
			"/p/p.yaml",
		]);
		expect(result.diagnostics).toEqual([]);
	});

	it("reports missing preset as V026 error", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "./missing.yaml" } },
		});
		const result = loadExtendsChain("/p/main.pfdsl", docs);
		expect(result.diagnostics).toHaveLength(1);
		expect(result.diagnostics[0]!.code).toBe("V026");
	});

	it("reports self-referential extends as V027 cycle error", () => {
		const docs = makeLoad({
			"/p/self.pfdsl": { frontmatter: { extends: "./self.pfdsl" } },
		});
		const result = loadExtendsChain("/p/self.pfdsl", docs);
		expect(result.diagnostics.some((d) => d.code === "V027")).toBe(true);
	});

	// the diagnostic code table: one diagnostic per independent cycle, never just the first.
	it("reports both disjoint extends cycles, not only the first", () => {
		const docs = makeLoad({
			"/p/a.pfdsl": { frontmatter: { extends: ["./b.pfdsl", "./c.pfdsl"] } },
			"/p/b.pfdsl": { frontmatter: { extends: "./a.pfdsl" } },
			"/p/c.pfdsl": { frontmatter: { extends: "./a.pfdsl" } },
		});
		const result = loadExtendsChain("/p/a.pfdsl", docs);
		expect(result.diagnostics.filter((d) => d.code === "V027")).toHaveLength(2);
	});

	it("leaves `file` off the entry's own diagnostics and names the nested preset for the rest", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: {
					extends: ["./gone.yaml", "/abs/m.yaml", "./preset.yaml"],
				},
			},
			"/p/preset.yaml": {
				frontmatter: {
					extends: ["./preset-gone.yaml", "https://example.com/p.yaml"],
				},
			},
		});
		const { diagnostics } = loadExtendsChain("/p/main.pfdsl", docs);
		expect(diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V026", "<entry>"],
			["V026", "<entry>"],
			["V026", "/p/preset.yaml"],
			["V026", "/p/preset.yaml"],
		]);
	});

	it("reports a missing preset once per referencing file and still loads it once", () => {
		const { load, calls } = makeCountingLoad({
			"/p/main.pfdsl": {
				frontmatter: { extends: ["./p1.yaml", "./p2.yaml", "./x.yaml"] },
			},
			"/p/p1.yaml": { frontmatter: { extends: "./x.yaml" } },
			"/p/p2.yaml": { frontmatter: { extends: "./x.yaml" } },
		});
		const { diagnostics } = loadExtendsChain("/p/main.pfdsl", load);
		expect(diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V026", "/p/p1.yaml"],
			["V026", "/p/p2.yaml"],
			["V026", "<entry>"],
		]);
		expect(calls.get("/p/x.yaml")).toBe(1);
	});

	it("reports a missing preset once when one file lists it twice", () => {
		const { load, calls } = makeCountingLoad({
			"/p/main.pfdsl": { frontmatter: { extends: ["./x.yaml", "./x.yaml"] } },
		});
		const { diagnostics } = loadExtendsChain("/p/main.pfdsl", load);
		expect(diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V026", "<entry>"],
		]);
		expect(calls.get("/p/x.yaml")).toBe(1);
	});

	it("leaves `file` off an extends cycle the entry closes itself, and names the preset that closes one", () => {
		const self = loadExtendsChain(
			"/p/self.pfdsl",
			makeLoad({
				"/p/self.pfdsl": { frontmatter: { extends: "./self.pfdsl" } },
			}),
		);
		expect(self.diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V027", "<entry>"],
		]);
		const hop = loadExtendsChain(
			"/p/a.pfdsl",
			makeLoad({
				"/p/a.pfdsl": { frontmatter: { extends: "./b.pfdsl" } },
				"/p/b.pfdsl": { frontmatter: { extends: "./a.pfdsl" } },
			}),
		);
		expect(hop.diagnostics.map((d) => [d.code, fileOf(d)])).toEqual([
			["V027", "/p/b.pfdsl"],
		]);
	});

	it("reports multi-hop extends cycle (a→b→c→a) as V027", () => {
		const docs = makeLoad({
			"/p/a.pfdsl": { frontmatter: { extends: "./b.pfdsl" } },
			"/p/b.pfdsl": { frontmatter: { extends: "./c.pfdsl" } },
			"/p/c.pfdsl": { frontmatter: { extends: "./a.pfdsl" } },
		});
		const result = loadExtendsChain("/p/a.pfdsl", docs);
		expect(result.diagnostics.some((d) => d.code === "V027")).toBe(true);
	});

	// The subflow loader has the same guard as the extends loader, but only the
	// extends side had a diamond test — removing the subflow guard left every
	// test green even though the shared child was then loaded once per parent
	// (#637).
	it("diamond: a subflow reached from two parents is loaded once", () => {
		const { load, calls } = makeCountingLoad({
			"/p/main.pfdsl": {
				frontmatter: {
					process: {
						P1: { subflow: "./shared.pfdsl" },
						P2: { subflow: "./shared.pfdsl" },
					},
				},
			},
			"/p/shared.pfdsl": { frontmatter: {} },
		});
		const result = loadSubflowGraph("/p/main.pfdsl", load);
		expect(result.diagnostics).toEqual([]);
		expect(calls.get("/p/shared.pfdsl")).toBe(1);
	});

	it("diamond: shared preset loaded once, no diagnostics", () => {
		const docs = makeLoad({
			"/p/a.pfdsl": { frontmatter: { extends: ["./b.pfdsl", "./c.pfdsl"] } },
			"/p/b.pfdsl": { frontmatter: { extends: "./d.pfdsl" } },
			"/p/c.pfdsl": { frontmatter: { extends: "./d.pfdsl" } },
			"/p/d.pfdsl": { frontmatter: {} },
		});
		const result = loadExtendsChain("/p/a.pfdsl", docs);
		expect(result.docs.size).toBe(4);
		expect(result.diagnostics).toEqual([]);
	});

	it("reports absolute path in extends as V026 (invalid extends path)", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "/abs/path.yaml" } },
		});
		const result = loadExtendsChain("/p/main.pfdsl", docs);
		expect(result.diagnostics).toHaveLength(1);
		expect(result.diagnostics[0]!.code).toBe("V026");
		expect(result.diagnostics[0]!.message).toContain("absolute");
	});

	it.each([
		["a drive-qualified path", "C:\\share\\p.yaml"],
		["a UNC share", "\\\\server\\share\\p.yaml"],
	])("rejects %s in extends without reading it", (_label, ref) => {
		const read: string[] = [];
		const result = loadExtendsChain("/p/main.pfdsl", (path) => {
			read.push(path);
			return path === "/p/main.pfdsl"
				? { frontmatter: { extends: ref } }
				: { frontmatter: {} };
		});
		expect(read).toEqual(["/p/main.pfdsl"]);
		expect(result.diagnostics).toHaveLength(1);
		expect(result.diagnostics[0]!.code).toBe("V026");
		expect(result.diagnostics[0]!.message).toContain("absolute");
	});

	it("reports URL in extends as V026", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "https://x/y.yaml" } },
		});
		const result = loadExtendsChain("/p/main.pfdsl", docs);
		expect(result.diagnostics).toHaveLength(1);
		expect(result.diagnostics[0]!.code).toBe("V026");
	});
});

// ---------------------------------------------------------------------------
// buildPresentationChain
// ---------------------------------------------------------------------------

describe("buildPresentationChain", () => {
	it("preserves the expanded public chain for a shared DAG", () => {
		const load = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: ["./a.yaml", "./b.yaml"] } },
			"/p/a.yaml": { frontmatter: { extends: "./base.yaml" } },
			"/p/b.yaml": { frontmatter: { extends: "./base.yaml" } },
			"/p/base.yaml": { frontmatter: {} },
		});
		const { docs } = loadExtendsChain("/p/main.pfdsl", load);
		expect(
			buildPresentationChain("/p/main.pfdsl", docs).map(({ path }) => path),
		).toEqual([
			"/p/base.yaml",
			"/p/a.yaml",
			"/p/base.yaml",
			"/p/b.yaml",
			"/p/main.pfdsl",
		]);
	});

	it("preserves first appearance of tag keys during effective DAG resolution", () => {
		const fm: Frontmatter = { extends: ["./a.yaml", "./b.yaml"] };
		const load = makeLoad({
			"/p/a.yaml": {
				frontmatter: { extends: "./base.yaml", tag: { a: { color: "blue" } } },
			},
			"/p/b.yaml": { frontmatter: { extends: "./base.yaml" } },
			"/p/base.yaml": { frontmatter: { tag: { x: { color: "red" } } } },
		});
		expect(
			Object.keys(
				resolveEffectiveFrontmatter("/p/main.pfdsl", fm, load)?.tag ?? {},
			),
		).toEqual(["x", "a"]);
	});

	it("preserves the legacy cyclic fallback chain and effective styles", () => {
		const files: Record<string, FakeDoc> = {
			"/p/main.pfdsl": {
				frontmatter: { extends: ["./a.yaml", "./c.yaml", "./b.yaml"] },
			},
			"/p/a.yaml": {
				frontmatter: {
					extends: "./b.yaml",
					statusStyles: { done: { fillcolor: "red" } },
					tag: { shared: { color: "red" } },
				},
			},
			"/p/b.yaml": { frontmatter: { extends: "./a.yaml" } },
			"/p/c.yaml": {
				frontmatter: {
					statusStyles: { done: { fillcolor: "blue" } },
					tag: { shared: { color: "blue" } },
				},
			},
		};
		const load = makeLoad(files);
		const { docs, diagnostics } = loadExtendsChain("/p/main.pfdsl", load);
		expect(diagnostics.some(({ code }) => code === "V027")).toBe(true);
		const chain = buildPresentationChain("/p/main.pfdsl", docs);
		expect(chain.map(({ path }) => path)).toEqual([
			"/p/b.yaml",
			"/p/a.yaml",
			"/p/c.yaml",
			"/p/a.yaml",
			"/p/b.yaml",
			"/p/main.pfdsl",
		]);
		expect(resolvePresentation(chain).statusStyles?.done?.fillcolor).toBe(
			"red",
		);
		expect(
			resolveEffectiveFrontmatter(
				"/p/main.pfdsl",
				files["/p/main.pfdsl"]!.frontmatter,
				load,
			)?.tag?.shared?.color,
		).toBe("red");
	});

	it("preserves later-parent precedence in the expanded public chain", () => {
		const load = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: { extends: ["./left.yaml", "./right.yaml"] },
			},
			"/p/left.yaml": {
				frontmatter: {
					extends: "./base.yaml",
					statusStyles: { done: { fillcolor: "green", color: "black" } },
				},
			},
			"/p/right.yaml": { frontmatter: { extends: "./base.yaml" } },
			"/p/base.yaml": {
				frontmatter: { statusStyles: { done: { fillcolor: "red" } } },
			},
		});
		const { docs } = loadExtendsChain("/p/main.pfdsl", load);
		const chain = buildPresentationChain("/p/main.pfdsl", docs);
		expect(chain.map(({ path }) => path)).toEqual([
			"/p/base.yaml",
			"/p/left.yaml",
			"/p/base.yaml",
			"/p/right.yaml",
			"/p/main.pfdsl",
		]);
		expect(resolvePresentation(chain).statusStyles?.done).toEqual({
			fillcolor: "red",
			color: "black",
		});
	});

	it("bounds a layered shared DAG by distinct files rather than inheritance routes", () => {
		const files: Record<string, FakeDoc> = {
			"/p/base.yaml": {
				frontmatter: { statusStyles: { done: { fillcolor: "red" } } },
			},
		};
		let refs = ["./base.yaml"];
		for (let depth = 0; depth < 18; depth++) {
			for (const side of ["a", "b"])
				files[`/p/${side}${depth}.yaml`] = { frontmatter: { extends: refs } };
			refs = [`./a${depth}.yaml`, `./b${depth}.yaml`];
		}
		files["/p/main.pfdsl"] = { frontmatter: { extends: refs } };
		const { load, calls } = makeCountingLoad(files);
		const { docs } = loadExtendsChain("/p/main.pfdsl", load);
		let reads = 0;
		const get = docs.get.bind(docs);
		docs.get = (path) => {
			reads++;
			return get(path);
		};
		const resolved = resolveLoadedPresentation("/p/main.pfdsl", docs);
		expect(reads).toBe(38);
		expect([...calls.values()].every((count) => count === 1)).toBe(true);
		expect(resolved.statusStyles?.done?.fillcolor).toBe("red");
	});

	it("single file, no extends → chain of just the entry", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { statusStyles: {} } },
		});
		const { docs: loaded } = loadExtendsChain("/p/main.pfdsl", docs);
		const chain = buildPresentationChain("/p/main.pfdsl", loaded);
		expect(chain.map((c) => c.path)).toEqual(["/p/main.pfdsl"]);
	});

	it("single preset → preset before entry (lowest priority first)", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "./p.yaml" } },
			"/p/p.yaml": { frontmatter: { statusStyles: {} } },
		});
		const { docs: loaded } = loadExtendsChain("/p/main.pfdsl", docs);
		const chain = buildPresentationChain("/p/main.pfdsl", loaded);
		expect(chain.map((c) => c.path)).toEqual(["/p/p.yaml", "/p/main.pfdsl"]);
	});

	it("multi-hop: grandparent preset resolves before parent, before entry", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "./mid.yaml" } },
			"/p/mid.yaml": { frontmatter: { extends: "./base.yaml" } },
			"/p/base.yaml": { frontmatter: { statusStyles: {} } },
		});
		const { docs: loaded } = loadExtendsChain("/p/main.pfdsl", docs);
		const chain = buildPresentationChain("/p/main.pfdsl", loaded);
		expect(chain.map((c) => c.path)).toEqual([
			"/p/base.yaml",
			"/p/mid.yaml",
			"/p/main.pfdsl",
		]);
	});

	it("multiple extends: earlier array entries resolve before later ones", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: { extends: ["./base.yaml", "./team.yaml"] },
			},
			"/p/base.yaml": { frontmatter: { statusStyles: {} } },
			"/p/team.yaml": { frontmatter: { statusStyles: {} } },
		});
		const { docs: loaded } = loadExtendsChain("/p/main.pfdsl", docs);
		const chain = buildPresentationChain("/p/main.pfdsl", loaded);
		expect(chain.map((c) => c.path)).toEqual([
			"/p/base.yaml",
			"/p/team.yaml",
			"/p/main.pfdsl",
		]);
	});

	it("feeding chain into resolvePresentation applies inherited statusStyles", () => {
		const docs = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "./p.yaml" } },
			"/p/p.yaml": {
				frontmatter: { statusStyles: { done: { fillcolor: "green" } } },
			},
		});
		const { docs: loaded } = loadExtendsChain("/p/main.pfdsl", docs);
		const chain = buildPresentationChain("/p/main.pfdsl", loaded);
		const result = resolvePresentation(chain);
		expect(result.statusStyles?.done?.fillcolor).toBe("green");
	});

	it("cycle: does not infinite-loop, still yields a chain", () => {
		const docs = makeLoad({
			"/p/self.pfdsl": { frontmatter: { extends: "./self.pfdsl" } },
		});
		const { docs: loaded } = loadExtendsChain("/p/self.pfdsl", docs);
		const chain = buildPresentationChain("/p/self.pfdsl", loaded);
		expect(chain.map((c) => c.path)).toEqual(["/p/self.pfdsl"]);
	});
});

// ---------------------------------------------------------------------------
// validatePresetKeys
// ---------------------------------------------------------------------------

describe("validatePresetKeys", () => {
	it.each([
		["an isolated node", "x\n"],
		["graph edges", "a >> p -> b\n"],
	])("rejects a preset with %s even without forbidden keys", (_name, body) => {
		const doc = analyze(`---\nstatusStyles: {}\n---\n${body}`);
		expect(
			validatePresetKeys("/p/p.pfdsl", doc.frontmatter, doc.document),
		).toEqual([expect.objectContaining({ code: "V028", severity: "error" })]);
	});

	it.each([
		"",
		"# Presentation settings only\n\n# No graph declarations\n",
	])("accepts a presentation-only preset with body %j", (body) => {
		const doc = analyze(`---\nstatusStyles: {}\n---\n${body}`);
		expect(
			validatePresetKeys("/p/p.pfdsl", doc.frontmatter, doc.document),
		).toEqual([]);
	});

	it("rejects graph content without frontmatter", () => {
		const doc = analyze("x\n");
		expect(
			validatePresetKeys("/p/p.pfdsl", doc.frontmatter, doc.document),
		).toEqual([expect.objectContaining({ code: "V028", severity: "error" })]);
	});

	it("returns [] when fm is null", () => {
		expect(validatePresetKeys("/p/p.yaml", null)).toEqual([]);
	});

	it("returns [] when only allowed keys present", () => {
		const fm: Frontmatter = {
			extends: "./base.yaml",
			statusStyles: {},
			tag: {},
			group: {},
		};
		expect(validatePresetKeys("/p/p.yaml", fm)).toEqual([]);
	});

	it("reports forbidden key 'artifact' as V028", () => {
		const fm: Frontmatter = { artifact: {} };
		const diags = validatePresetKeys("/p/p.yaml", fm);
		expect(diags).toHaveLength(1);
		expect(diags[0]!.code).toBe("V028");
		expect(diags[0]!.message).toContain("artifact");
	});

	it("reports forbidden key 'process' as V028", () => {
		const fm: Frontmatter = { process: {} };
		const diags = validatePresetKeys("/p/p.yaml", fm);
		expect(diags).toHaveLength(1);
		expect(diags[0]!.code).toBe("V028");
	});

	it("reports forbidden key 'title' as V028", () => {
		const fm: Frontmatter = { title: "My Flow" };
		const diags = validatePresetKeys("/p/p.yaml", fm);
		expect(diags).toHaveLength(1);
		expect(diags[0]!.code).toBe("V028");
	});

	it("reports multiple forbidden keys as multiple V028 errors", () => {
		const fm: Frontmatter = { title: "x", artifact: {}, process: {} };
		const diags = validatePresetKeys("/p/p.yaml", fm);
		expect(diags.length).toBeGreaterThanOrEqual(3);
		expect(diags.every((d) => d.code === "V028")).toBe(true);
	});

	it("'extends' itself is allowed — no error", () => {
		const fm: Frontmatter = { extends: "./base.yaml" };
		expect(validatePresetKeys("/p/p.yaml", fm)).toEqual([]);
	});
});

// ---------------------------------------------------------------------------
// resolvePresentation
// ---------------------------------------------------------------------------

describe("resolvePresentation", () => {
	it("empty chain → all fields undefined", () => {
		const result = resolvePresentation([]);
		expect(result).toEqual({
			statusStyles: undefined,
			tag: undefined,
			group: undefined,
		});
	});

	it("single preset with statusStyles.done.fillcolor sets value", () => {
		const result = resolvePresentation([
			{
				path: "/p/p.yaml",
				fm: { statusStyles: { done: { fillcolor: "green" } } },
			},
		]);
		expect(result.statusStyles?.done?.fillcolor).toBe("green");
	});

	it("local overrides preset: last writer wins on fillcolor", () => {
		const result = resolvePresentation([
			{
				path: "/p/p.yaml",
				fm: { statusStyles: { done: { fillcolor: "green" } } },
			},
			{
				path: "/p/main.pfdsl",
				fm: { statusStyles: { done: { fillcolor: "blue" } } },
			},
		]);
		expect(result.statusStyles?.done?.fillcolor).toBe("blue");
	});

	it("deep merge: sibling attribute preserved when only one attr overridden (E1)", () => {
		const result = resolvePresentation([
			{
				path: "/p/p.yaml",
				fm: {
					statusStyles: { done: { fillcolor: "green", fontcolor: "white" } },
				},
			},
			{
				path: "/p/main.pfdsl",
				fm: { statusStyles: { done: { fillcolor: "blue" } } },
			},
		]);
		expect(result.statusStyles?.done?.fillcolor).toBe("blue");
		expect(result.statusStyles?.done?.fontcolor).toBe("white");
	});

	it("multi-preset: last element wins", () => {
		const result = resolvePresentation([
			{
				path: "/p/base.yaml",
				fm: { statusStyles: { done: { fillcolor: "green" } } },
			},
			{
				path: "/p/mid.yaml",
				fm: { statusStyles: { done: { fillcolor: "yellow" } } },
			},
			{
				path: "/p/main.pfdsl",
				fm: { statusStyles: { done: { fillcolor: "blue" } } },
			},
		]);
		expect(result.statusStyles?.done?.fillcolor).toBe("blue");
	});

	it("wip preserved when only done overridden", () => {
		const result = resolvePresentation([
			{
				path: "/p/p.yaml",
				fm: {
					statusStyles: {
						done: { fillcolor: "green" },
						wip: { fillcolor: "yellow" },
					},
				},
			},
			{
				path: "/p/main.pfdsl",
				fm: { statusStyles: { done: { fillcolor: "blue" } } },
			},
		]);
		expect(result.statusStyles?.done?.fillcolor).toBe("blue");
		expect(result.statusStyles?.wip?.fillcolor).toBe("yellow");
	});

	it("tag deep merge: style attribute preserved, label overridden", () => {
		const result = resolvePresentation([
			{
				path: "/p/p.yaml",
				fm: { tag: { urgent: { label: "!", style: { color: "red" } } } },
			},
			{ path: "/p/main.pfdsl", fm: { tag: { urgent: { label: "URGENT" } } } },
		]);
		expect(result.tag?.urgent?.style?.color).toBe("red");
		expect(result.tag?.urgent?.label).toBe("URGENT");
	});

	it("group merge: fields from both preset and local combined", () => {
		const result = resolvePresentation([
			{ path: "/p/p.yaml", fm: { group: { team: { label: "Team A" } } } },
			{ path: "/p/main.pfdsl", fm: { group: { team: { color: "blue" } } } },
		]);
		expect(result.group?.team?.label).toBe("Team A");
		expect(result.group?.team?.color).toBe("blue");
	});
});

// ---------------------------------------------------------------------------
// resolveEffectiveFrontmatter
// ---------------------------------------------------------------------------

describe("resolveLoadedPresentation", () => {
	it("preserves lenient values for a prototype-sensitive invalid status preset", () => {
		const docs = new Map<string, FakeDoc>([
			["/p/main.pfdsl", { frontmatter: { extends: "./a.yaml" } }],
			[
				"/p/a.yaml",
				{
					frontmatter: {
						statusStyles: JSON.parse(
							'{"__proto__":{"done":{"fillcolor":"red"}}}',
						),
					},
				},
			],
		]);
		for (const excludeEntry of [false, true]) {
			const actual = resolveLoadedPresentation("/p/main.pfdsl", docs, {
				excludeEntry,
			});
			const expected = resolvePresentation(
				buildPresentationChain("/p/main.pfdsl", docs).filter(
					({ path }) => !(excludeEntry && path === "/p/main.pfdsl"),
				),
			);
			expect(actual.statusStyles?.done?.fillcolor).toBe("red");
			expect(Object.getPrototypeOf(actual.statusStyles)).toEqual(
				Object.getPrototypeOf(expected.statusStyles),
			);
		}
	});

	it("preserves prototype-sensitive tag and group metadata from presets", () => {
		const docs = new Map<string, FakeDoc>([
			["/p/main.pfdsl", { frontmatter: { extends: "./a.yaml" } }],
			[
				"/p/a.yaml",
				{
					frontmatter: {
						tag: {
							["__proto__"]: {
								style: { fillcolor: "red" },
								inherited: { label: "Inherited" },
							},
							inherited: { style: { color: "white" } },
						},
						group: {
							["__proto__"]: { label: "Proto", inherited: { color: "blue" } },
							inherited: { label: "Inherited" },
						},
					},
				},
			],
		]);
		for (const excludeEntry of [false, true]) {
			const expected = resolvePresentation(
				buildPresentationChain("/p/main.pfdsl", docs).filter(
					({ path }) => !(excludeEntry && path === "/p/main.pfdsl"),
				),
			);
			const actual = resolveLoadedPresentation("/p/main.pfdsl", docs, {
				excludeEntry,
			});
			expect(actual.tag?.__proto__?.style?.fillcolor).toBe("red");
			expect(actual.group?.__proto__?.label).toBe("Proto");
			expect(actual.tag?.inherited).toEqual(expected.tag?.inherited);
			expect(actual.group?.inherited).toEqual(expected.group?.inherited);
			expect(Object.getPrototypeOf(actual.tag)).toEqual(
				Object.getPrototypeOf(expected.tag),
			);
			expect(Object.getPrototypeOf(actual.group)).toEqual(
				Object.getPrototypeOf(expected.group),
			);
			expect(Object.keys(actual.tag ?? {})).toEqual(
				Object.keys(expected.tag ?? {}),
			);
		}
	});

	it("matches expanded merging for shared attributes and extension values", () => {
		const docs = new Map<string, FakeDoc>([
			[
				"/p/main.pfdsl",
				{
					frontmatter: {
						extends: ["./left.yaml", "./right.yaml"],
						group: { team: { label: "Local" } },
					},
				},
			],
			[
				"/p/left.yaml",
				{
					frontmatter: {
						extends: "./base.yaml",
						statusStyles: { done: { color: "black", fillcolor: "blue" } },
						tag: {
							shared: { style: { color: "blue" }, custom: ["left"] },
							left: { label: "Left" },
						},
						group: { team: { color: "blue", custom: { left: true } } },
					},
				},
			],
			[
				"/p/right.yaml",
				{
					frontmatter: {
						extends: ["./base.yaml", "./missing.yaml", "/invalid.yaml"],
					},
				},
			],
			[
				"/p/base.yaml",
				{
					frontmatter: {
						statusStyles: { done: { fillcolor: "red" } },
						tag: {
							shared: { style: { fillcolor: "red" }, custom: { base: true } },
						},
						group: { team: { label: "Base", custom: ["base"] } },
					},
				},
			],
		]);
		const expanded = buildPresentationChain("/p/main.pfdsl", docs);
		for (const excludeEntry of [false, true]) {
			const expected = resolvePresentation(
				expanded.filter(
					({ path }) => !(excludeEntry && path === "/p/main.pfdsl"),
				),
			);
			const actual = resolveLoadedPresentation("/p/main.pfdsl", docs, {
				excludeEntry,
			});
			expect(actual).toEqual(expected);
			expect(Object.keys(actual.tag ?? {})).toEqual(
				Object.keys(expected.tag ?? {}),
			);
		}
		expect(
			resolveLoadedPresentation("/p/main.pfdsl", docs).statusStyles?.done,
		).toEqual({ fillcolor: "red", color: "black" });
		expect(
			resolveLoadedPresentation("/p/main.pfdsl", docs, { excludeEntry: true })
				.group?.team?.label,
		).toBe("Base");
	});

	it("discards partial DAG results when a later parent reaches a cycle", () => {
		const docs = new Map<string, FakeDoc>([
			[
				"/p/main.pfdsl",
				{
					frontmatter: {
						extends: ["./c.yaml", "./a.yaml", "./b.yaml"],
						group: { local: { label: "Local" } },
					},
				},
			],
			[
				"/p/a.yaml",
				{
					frontmatter: {
						extends: "./b.yaml",
						statusStyles: { done: { fillcolor: "red" } },
					},
				},
			],
			["/p/b.yaml", { frontmatter: { extends: "./a.yaml" } }],
			[
				"/p/c.yaml",
				{ frontmatter: { statusStyles: { done: { fillcolor: "blue" } } } },
			],
		]);
		for (const excludeEntry of [false, true]) {
			const chain = buildPresentationChain("/p/main.pfdsl", docs).filter(
				({ path }) => !(excludeEntry && path === "/p/main.pfdsl"),
			);
			expect(
				resolveLoadedPresentation("/p/main.pfdsl", docs, { excludeEntry }),
			).toEqual(resolvePresentation(chain));
		}
		expect(
			resolveLoadedPresentation("/p/main.pfdsl", docs, { excludeEntry: true })
				.group,
		).toBeUndefined();
	});
});

describe("resolveEffectiveFrontmatter", () => {
	it("merges preset statusStyles/tag/group into the entry frontmatter", () => {
		const load = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "./p.yaml" } },
			"/p/p.yaml": {
				frontmatter: {
					statusStyles: { done: { fillcolor: "green" } },
					tag: { urgent: { label: "!" } },
					group: { team: { label: "Team A" } },
				},
			},
		});
		const fm: Frontmatter = { extends: "./p.yaml", title: "t" };
		const eff = resolveEffectiveFrontmatter("/p/main.pfdsl", fm, load);
		expect(eff?.title).toBe("t");
		expect(eff?.statusStyles?.done?.fillcolor).toBe("green");
		expect(eff?.tag?.urgent?.label).toBe("!");
		expect(eff?.group?.team?.label).toBe("Team A");
	});

	it("local values override preset values (local wins last)", () => {
		const load = makeLoad({
			"/p/main.pfdsl": {
				frontmatter: {
					extends: "./p.yaml",
					statusStyles: { done: { fillcolor: "blue" } },
				},
			},
			"/p/p.yaml": {
				frontmatter: { statusStyles: { done: { fillcolor: "green" } } },
			},
		});
		const fm: Frontmatter = {
			extends: "./p.yaml",
			statusStyles: { done: { fillcolor: "blue" } },
		};
		const eff = resolveEffectiveFrontmatter("/p/main.pfdsl", fm, load);
		expect(eff?.statusStyles?.done?.fillcolor).toBe("blue");
	});

	it("no extends chain contributions → returns the original frontmatter object", () => {
		const load = makeLoad({
			"/p/main.pfdsl": { frontmatter: { title: "t" } },
		});
		const fm: Frontmatter = { title: "t" };
		expect(resolveEffectiveFrontmatter("/p/main.pfdsl", fm, load)).toBe(fm);
	});

	it("null entry frontmatter does not resurrect disk extends", () => {
		const load = makeLoad({
			"/p/main.pfdsl": { frontmatter: { extends: "./p.yaml" } },
			"/p/p.yaml": {
				frontmatter: { statusStyles: { done: { fillcolor: "green" } } },
			},
		});
		const eff = resolveEffectiveFrontmatter("/p/main.pfdsl", null, load);
		expect(eff).toBeNull();
	});
});

describe("wrapPresetSource", () => {
	it("wraps a plain YAML preset (no --- delimiters) as frontmatter", () => {
		expect(wrapPresetSource("/p/p.yaml", "tag: {}")).toBe(
			"---\ntag: {}\n---\n",
		);
	});

	it("leaves a .yaml file that already starts with --- untouched", () => {
		expect(wrapPresetSource("/p/p.yaml", "---\ntag: {}\n---\n")).toBe(
			"---\ntag: {}\n---\n",
		);
	});

	it("leaves a .pfdsl source untouched", () => {
		expect(wrapPresetSource("/p/m.pfdsl", "a >> P -> b\n")).toBe(
			"a >> P -> b\n",
		);
	});

	it("wraps .yml as well", () => {
		expect(wrapPresetSource("/p/p.yml", "tag: {}")).toBe("---\ntag: {}\n---\n");
	});
});

describe("parentBoundaryArtifacts", () => {
	it("collects the normal inputs and the outputs of one process, not its feedback inputs or another process's edges", () => {
		const edges: NormalizedEdge[] = [
			{ kind: "input", artifact: "a", process: "P" },
			{ kind: "feedback", artifact: "fb", process: "P" },
			{ kind: "output", process: "P", artifact: "b" },
			{ kind: "input", artifact: "x", process: "Q" },
			{ kind: "output", process: "Q", artifact: "y" },
		];
		expect(parentBoundaryArtifacts(edges, "P")).toEqual({
			inputs: new Set(["a"]),
			outputs: new Set(["b"]),
		});
	});
});

describe("subflowBoundaryDiagnostics", () => {
	const child = analyze("order >> pack -> shipment\n");
	const parentSource = (body: string) =>
		`---\nprocess:\n  P:\n    subflow: ./child.pfdsl\n---\n${body}\n`;
	const check = (body: string) => {
		const parent = analyze(parentSource(body));
		const docs: Record<string, ReturnType<typeof analyze>> = {
			"/p/parent.pfdsl": parent,
			"/p/child.pfdsl": child,
		};
		return subflowBoundaryDiagnostics(
			"/p/parent.pfdsl",
			parent.edges,
			parent.frontmatter,
			(path) => docs[path] ?? null,
		);
	};

	it("reports nothing when the parent's boundary matches the child's", () => {
		const result = check("order >> P -> shipment");
		expect(result.diagnostics).toEqual([]);
		expect([...result.docs.keys()]).toEqual([
			"/p/parent.pfdsl",
			"/p/child.pfdsl",
		]);
	});

	it("reports a boundary mismatch (V034)", () => {
		const result = check("order >> P -> z");
		expect(result.diagnostics.map((d) => d.code)).toContain("V034");
	});

	it("reports a missing child (V021) and skips its boundary check", () => {
		const parent = analyze(parentSource("order >> P -> z"));
		const result = subflowBoundaryDiagnostics(
			"/p/parent.pfdsl",
			parent.edges,
			parent.frontmatter,
			(path) => (path === "/p/parent.pfdsl" ? parent : null),
		);
		expect(result.diagnostics.map((d) => d.code)).toEqual(["V021"]);
		// The entry's own diagnostic carries no `file`, like its boundary ones.
		expect(fileOf(result.diagnostics[0]!)).toBe("<entry>");
	});
});
