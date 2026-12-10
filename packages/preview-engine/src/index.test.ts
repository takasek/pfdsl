import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyze } from "@pfdsl/core";
import { describe, expect, it } from "vitest";
import { renderDiff, renderDotToSvg, renderGraph } from "./index.js";

const samplesDir = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"../../../docs/samples",
);

describe("renderGraph", () => {
	const { graph, frontmatter } = analyze("req >> design -> spec\n");

	it("renders the graph's edges as DOT", async () => {
		const dot = await renderGraph(graph, frontmatter, { format: "dot" });
		expect(dot).toContain('"req" -> "design"');
		expect(dot).toContain('"design" -> "spec"');
	});

	it("renders the graph's nodes as SVG by default", async () => {
		const svg = await renderGraph(graph, frontmatter);
		expect(svg).toContain("<title>req</title>");
		expect(svg).toContain("<title>spec</title>");
	});
});

describe("renderDiff", () => {
	const before = analyze("old >> design -> spec\n");
	const after = analyze("new >> design -> spec\n");

	it("marks removed and added edges in DOT", async () => {
		const dot = await renderDiff(
			before.graph,
			before.frontmatter,
			after.graph,
			after.frontmatter,
			{ format: "dot" },
		);
		expect(dot).toContain('"old" -> "design" [color="#dc3545"');
		expect(dot).toContain('"new" -> "design" [color="#28a745"');
	});

	it("shows nodes from both revisions and omits unaffected nodes in SVG", async () => {
		const svg = await renderDiff(
			before.graph,
			before.frontmatter,
			after.graph,
			after.frontmatter,
			{ format: "svg" },
		);
		expect(svg).toContain("<title>old</title>");
		expect(svg).toContain("<title>new</title>");
		expect(svg).not.toContain("<title>spec</title>");
	});
});

// Deterministic drift guard for docs/samples/*.svg. gen-samples.mjs renders
// through this same renderDotToSvg (wasm graphviz), so given the committed
// .dot the output is byte-identical to the committed .svg — no host `dot`
// binary version to drift against. Mechanically enforces what `make
// gen-samples` produces so a stale render is caught in pre-commit and CI.
describe("docs/samples svg drift", () => {
	const dotFiles = readdirSync(samplesDir)
		.filter((f) => f.endsWith(".dot"))
		.sort();

	for (const f of dotFiles) {
		const base = f.replace(/\.dot$/, "");
		it(`${base}.svg equals renderDotToSvg(${base}.dot)`, async () => {
			const dot = readFileSync(resolve(samplesDir, f), "utf-8");
			const committed = readFileSync(
				resolve(samplesDir, `${base}.svg`),
				"utf-8",
			);
			expect(committed).toBe(await renderDotToSvg(dot));
		});
	}
});
