import { describe, expect, it } from "vitest";
import {
	computeDependsOn,
	computeImpact,
	computeNeighbors,
	computeOrphans,
	computePaths,
	computeStats,
} from "./graph-analysis.js";
import { analyze } from "./index.js";

const source =
	"req >> design -> spec\nspec >> build -> code\nspec >> review -> report\n";
const { graph } = analyze(source);
const withFeedback = analyze(`${source}report >>? design\n`).graph;

describe("computeNeighbors", () => {
	it("returns predecessors (in-edges) and successors (out-edges) of an artifact", () => {
		expect(computeNeighbors(graph, "spec")).toEqual({
			predecessors: [{ id: "design", kind: "primary" }],
			successors: [
				{ id: "build", kind: "primary" },
				{ id: "review", kind: "primary" },
			],
			neighborKind: "process",
		});
	});

	it("returns predecessors and successors of a process", () => {
		expect(computeNeighbors(graph, "build")).toEqual({
			predecessors: [{ id: "spec", kind: "primary" }],
			successors: [{ id: "code", kind: "primary" }],
			neighborKind: "artifact",
		});
	});

	it("returns empty arrays for a node with no edges on one side", () => {
		expect(computeNeighbors(graph, "req")).toEqual({
			predecessors: [],
			successors: [{ id: "design", kind: "primary" }],
			neighborKind: "process",
		});
	});

	// A `>>?` neighbor is a direct edge of the node, so a query for direct
	// neighbors that omits it returns an image with the feedback wiring missing
	// — which is exactly what audits of feedback wiring use this for (#828).
	it("reports the artifact of an incoming feedback edge as a predecessor", () => {
		expect(computeNeighbors(withFeedback, "design")).toEqual({
			predecessors: [
				{ id: "req", kind: "primary" },
				{ id: "report", kind: "feedback" },
			],
			successors: [{ id: "spec", kind: "primary" }],
			neighborKind: "artifact",
		});
	});

	it("reports the process of an outgoing feedback edge as a successor", () => {
		expect(computeNeighbors(withFeedback, "report")).toEqual({
			predecessors: [{ id: "review", kind: "primary" }],
			successors: [{ id: "design", kind: "feedback" }],
			neighborKind: "process",
		});
	});

	it("reports no neighbor kind for a group", () => {
		const withGroup = analyze(
			`---\ngroup:\n  frontend: {}\n---\n${source}`,
		).graph;
		expect(computeNeighbors(withGroup, "frontend")).toEqual({
			predecessors: [],
			successors: [],
			neighborKind: null,
		});
	});
});

describe("computeImpact", () => {
	it("follows primary edges downstream without following the report feedback loop", () => {
		expect(computeImpact(withFeedback, "spec").sort()).toEqual([
			"build",
			"code",
			"report",
			"review",
		]);
	});

	it("returns an empty array for a terminal node", () => {
		expect(computeImpact(withFeedback, "report")).toEqual([]);
	});
});

describe("computeDependsOn", () => {
	it("follows primary dependencies upstream without following feedback into design", () => {
		expect(computeDependsOn(withFeedback, "code").sort()).toEqual([
			"build",
			"design",
			"req",
			"spec",
		]);
	});

	it("returns an empty array for a source node", () => {
		expect(computeDependsOn(graph, "req")).toEqual([]);
	});
});

describe("computePaths", () => {
	it("finds both branches to a shared destination and ignores the feedback shortcut", () => {
		const { graph } = analyze(
			"spec >> build -> code\nspec >> review -> report\n[code, report] >> release -> shipped\nspec >>? release\n",
		);
		const paths = computePaths(graph, "spec", "shipped");
		expect(paths).toHaveLength(2);
		expect(paths).toEqual(
			expect.arrayContaining([
				["spec", "build", "code", "release", "shipped"],
				["spec", "review", "report", "release", "shipped"],
			]),
		);
	});

	it("returns an empty array when no path exists", () => {
		expect(computePaths(graph, "code", "report")).toEqual([]);
	});

	it("returns a single-node path when from equals to and the node exists", () => {
		expect(computePaths(graph, "spec", "spec")).toEqual([["spec"]]);
	});
});

describe("computeStats", () => {
	it("ranks every node by primary degree then ID, counting feedback separately", () => {
		const model = analyze(
			`${source}report >>? design\nguide >>? design\nguide >>? review\n`,
		).graph;
		const rows = computeStats(model).map((node) => [
			node.id,
			node.kind,
			[node.fanIn, node.fanOut],
			[node.feedbackFanIn, node.feedbackFanOut],
		]);
		expect(rows).toEqual([
			["spec", "artifact", [1, 2], [0, 0]],
			["build", "process", [1, 1], [0, 0]],
			["design", "process", [1, 1], [2, 0]],
			["review", "process", [1, 1], [1, 0]],
			["code", "artifact", [1, 0], [0, 0]],
			["report", "artifact", [1, 0], [0, 1]],
			["req", "artifact", [0, 1], [0, 0]],
			["guide", "artifact", [0, 0], [0, 2]],
		]);
	});
});

describe("computeOrphans", () => {
	it("returns an empty list when every node is connected", () => {
		expect(computeOrphans(graph)).toEqual([]);
	});

	it("lists only unwired processes and artifacts in ID order", () => {
		const model = analyze(`---
process:
  unused: {}
group:
  planning: {}
---
${source}loose
guide >>? check
`).graph;
		expect(computeOrphans(model)).toEqual([
			{ id: "loose", kind: "artifact" },
			{ id: "unused", kind: "process" },
		]);
	});
});
