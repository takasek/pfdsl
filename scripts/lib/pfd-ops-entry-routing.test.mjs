import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (path) => readFileSync(path, "utf8");
const skill = read(".claude/skills/pfd-ops/SKILL.md");
const opsBinding = read(".pfdsl/bindings/pfd-ops.md");
const opsBindingHeadings = new Set(
	[...opsBinding.matchAll(/^#{2,6} (.+)$/gm)].map((match) => match[1]),
);

function namedOpsBindingReferences(markdown, sourcePath) {
	const references = [];
	for (const line of markdown.split("\n")) {
		const pathCitation = line.match(
			/\.pfdsl\/bindings\/pfd-ops\.md`?\s*(「[^」]+」(?:の「[^」]+」)*)/,
		);
		if (pathCitation) {
			for (const match of pathCitation[1].matchAll(/「([^」]+)」/g)) {
				references.push({ sourcePath, heading: match[1] });
			}
		}
		for (const match of line.matchAll(/\bbinding「([^」]+)」/g)) {
			references.push({ sourcePath, heading: match[1] });
		}
		if (sourcePath === ".pfdsl/bindings/pfd-retro.md") {
			for (const match of line.matchAll(/同節「([^」]+)」/g)) {
				references.push({ sourcePath, heading: match[1] });
			}
		}
		if (sourcePath === ".pfdsl/bindings/pfd-ops.md") {
			for (const match of line.matchAll(
				/(?:本節末尾の|本節の|本節|本 binding の|上の|同節の?)「([^」]+)」/g,
			)) {
				references.push({ sourcePath, heading: match[1] });
			}
		}
	}
	return references;
}

describe("pfd-ops entry routing", () => {
	it("keeps the plugin self-check without legacy flags", () => {
		assert.match(
			skill,
			/node \$\{CLAUDE_PLUGIN_ROOT\}\/skills\/pfd-ops\/scripts\/check-install-sync\.mjs\n/,
		);
		assert.ok(
			read(".claude/skills/pfd-ops/scripts/check-install-sync.mjs").length > 0,
		);
	});
	it("resolves active named binding references to existing headings", () => {
		const activeBindingDocuments = [
			".pfdsl/workflow.md",
			".pfdsl/roadmap.md",
			".pfdsl/bindings/pfd-retro.md",
			".pfdsl/bindings/pfd-ops.md",
		];
		for (const sourcePath of activeBindingDocuments) {
			for (const reference of namedOpsBindingReferences(
				read(sourcePath),
				sourcePath,
			)) {
				assert.ok(
					opsBindingHeadings.has(reference.heading),
					`${reference.sourcePath} references missing pfd-ops binding heading: ${reference.heading}`,
				);
			}
		}
	});
});
