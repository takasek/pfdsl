import { describe, expect, it } from "vitest";
import { extractDocumentLinks } from "./document-link-logic.js";

const DOC_PATH = "/repo/.pfdsl/roadmap.pfdsl";

const MINIMAL_PFDSL = `---
artifact:
  spec:
    location: ../docs/spec.md
  published:
    location: https://github.com/takasek/pfdsl/issues/1
process:
  build:
    subflow: sub.pfdsl
---

spec >> build -> published
`;

describe("extractDocumentLinks", () => {
	it("omits unresolved artifact paths while retaining URL and process links", () => {
		const source =
			"---\nbaseRef: {source: repo, revision: main}\nartifact: {a: {location: [plan.md, https://example.com/plan]}}\nprocess: {p: {location: script.mjs, subflow: child.pfdsl}}\n---\na >> p -> b\n";
		expect(
			extractDocumentLinks(source, DOC_PATH).map((link) => link.target),
		).toEqual([
			"https://example.com/plan",
			"file:///repo/.pfdsl/script.mjs",
			"file:///repo/.pfdsl/child.pfdsl",
		]);
	});
	it("links only authored location and subflow values to their resolved targets", () => {
		const lines = MINIMAL_PFDSL.split("\n");
		expect(
			extractDocumentLinks(MINIMAL_PFDSL, DOC_PATH).map((link) => [
				lines[link.line]!.slice(link.startChar, link.endChar),
				link.target,
			]),
		).toEqual([
			["../docs/spec.md", "file:///repo/docs/spec.md"],
			[
				"https://github.com/takasek/pfdsl/issues/1",
				"https://github.com/takasek/pfdsl/issues/1",
			],
			["sub.pfdsl", "file:///repo/.pfdsl/sub.pfdsl"],
		]);
	});

	it.each([
		"file:///repo/docs/spec.md?revision=1",
		"vscode://publisher.extension/open",
		"custom+archive://host/spec",
	])("preserves the URI in a quoted location: %s", (target) => {
		const src = `---\nbasePath: ../\nartifact:\n  a:\n    location: "${target}"\n---\n`;
		const links = extractDocumentLinks(src, DOC_PATH);
		expect(links).toHaveLength(1);
		expect(links[0]?.target).toBe(target);
		const link = links[0]!;
		expect(
			src.split("\n")[link.line]?.slice(link.startChar, link.endChar),
		).toBe(target);
	});

	it.each([
		'    location: ["vscode://publisher.extension/open", "docs/spec.md"]',
		'    location:\n      - "vscode://publisher.extension/open"\n      - "docs/spec.md"',
	])("preserves URI and file resolution in quoted arrays: %s", (field) => {
		const src = `---\nbasePath: ../\nartifact:\n  a:\n${field}\n---\n`;
		expect(
			extractDocumentLinks(src, DOC_PATH).map((link) => link.target),
		).toEqual([
			"vscode://publisher.extension/open",
			"file:///repo/docs/spec.md",
		]);
	});

	it("returns empty array when there is no frontmatter", () => {
		const src = "spec >> build -> published\n";
		expect(extractDocumentLinks(src, DOC_PATH)).toEqual([]);
	});

	it("encodes URI-special characters in a quoted local filename", () => {
		const src = `---\nbasePath: ../\nartifact:\n  a:\n    location: "docs/design, #100%.md"\n---\n`;
		const links = extractDocumentLinks(src, DOC_PATH);
		expect(links).toHaveLength(1);
		expect(links[0]?.target).toBe("file:///repo/docs/design,%20%23100%25.md");
		const link = links[0]!;
		expect(
			src.split("\n")[link.line]?.slice(link.startChar, link.endChar),
		).toBe("docs/design, #100%.md");
	});

	it("resolves location relative to basePath when basePath is specified", () => {
		const src = `---\nbasePath: ../\nartifact:\n  a:\n    location: config.json\n---\n`;
		const links = extractDocumentLinks(src, DOC_PATH);
		expect(links).toHaveLength(1);
		// DOC_PATH is /repo/.pfdsl/roadmap.pfdsl; basePath ../ → /repo/; config.json → /repo/config.json
		expect(links[0]?.target).toBe("file:///repo/config.json");
	});

	it("does not apply basePath to subflow: links (always relative to the .pfdsl file's directory)", () => {
		const src = `---\nbasePath: ../\nprocess:\n  build:\n    subflow: sub.pfdsl\n---\n`;
		const links = extractDocumentLinks(src, DOC_PATH);
		expect(links).toHaveLength(1);
		// DOC_PATH is /repo/.pfdsl/roadmap.pfdsl; subflow ignores basePath → /repo/.pfdsl/sub.pfdsl
		expect(links[0]?.target).toBe("file:///repo/.pfdsl/sub.pfdsl");
	});

	it.each([
		"    location:\n      - src/foo.ts\n      - src/bar.ts",
		"    location: [src/foo.ts, src/bar.ts]",
		"    location:\n      [\n        src/foo.ts,\n        src/bar.ts,\n      ]",
	])("links each array item's own source span and destination: %s", (field) => {
		const source = `---\nartifact:\n  a:\n${field}\n---\n`;
		const lines = source.split("\n");
		expect(
			extractDocumentLinks(source, DOC_PATH).map((link) => [
				lines[link.line]!.slice(link.startChar, link.endChar),
				link.target,
			]),
		).toEqual([
			["src/foo.ts", "file:///repo/.pfdsl/src/foo.ts"],
			["src/bar.ts", "file:///repo/.pfdsl/src/bar.ts"],
		]);
	});
});
