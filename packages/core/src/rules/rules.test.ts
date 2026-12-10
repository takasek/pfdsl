import { describe, expect, it } from "vitest";
import { lex } from "../lexer.js";
import { normalize } from "../normalizer.js";
import { parseTokens } from "../parser.js";
import type { Frontmatter } from "../types/index.js";
import { RULES } from "../validator.js";
import { buildRuleContext, type ValidateOptions } from "./context.js";

function contextFor(
	src: string,
	fm: Frontmatter | null = null,
	options: ValidateOptions = {},
) {
	const { tokens } = lex(src);
	const { document } = parseTokens(tokens);
	const { edges, nodeKinds } = normalize(document, fm);
	return buildRuleContext(edges, nodeKinds, fm, options);
}

describe("the rule registry", () => {
	it("holds no duplicate entries, which would double every diagnostic", () => {
		expect(new Set(RULES).size).toBe(RULES.length);
	});
});

describe("buildRuleContext", () => {
	it("normalizes a YAML-null declaration to an empty record (#490)", () => {
		const fm = {
			artifact: { A: null },
			process: { P: null },
		} as unknown as Frontmatter;
		const ctx = contextFor("A >> P -> B", fm);
		expect(ctx.artifactMeta.A).toEqual({});
		expect(ctx.processMeta.P).toEqual({});
	});

	it("collects every process that touches an edge of any kind", () => {
		const ctx = contextFor("a >> p -> b\nx >>? q\nr -> c");
		expect(ctx.edgeProcesses).toEqual(new Set(["p", "q", "r"]));
	});

	it("builds primary adjacency without feedback edges", () => {
		const ctx = contextFor("a >> p -> b\nb >>? p");
		expect(ctx.primaryAdj.get("a")).toEqual(["p"]);
		expect(ctx.primaryAdj.get("p")).toEqual(["b"]);
		// the feedback edge contributes no b -> p link
		expect(ctx.primaryAdj.get("b")).toBeUndefined();
	});

	it("counts a feedback-only node among the nodes that have edges", () => {
		const ctx = contextFor("a >> p -> b\nx >>? p");
		expect(ctx.nodesWithEdges.has("x")).toBe(true);
	});

	it("falls back to a zero range when no source was supplied", () => {
		expect(contextFor("A >> P -> B").rangeOf("A").start.line).toBe(1);
	});

	it("finds a declaration's range when the source was supplied", () => {
		const src = [
			"---",
			"artifact:",
			"  myArt:",
			"    status: done",
			"---",
			"",
		].join("\n");
		const fm: Frontmatter = { artifact: { myArt: { status: "done" } } };
		const ctx = contextFor("A >> P -> myArt", fm, { source: src });
		expect(ctx.rangeOf("myArt").start.line).toBe(3);
	});
});
