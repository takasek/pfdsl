import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

// The pfdsl skill tells readers how to reach a rule in references/spec.md
// from the section number `pfdsl explain` prints (#1600). Most rules sit in
// `###` / `####` subsections, and top-level headings put a dot after the
// number (`## 9.`), so the advertised search has to reach both.
const skill = readFileSync("scripts/skill-template/SKILL.md", "utf8");
describe("pfdsl skill: reading references/spec.md by section number", () => {
	it("does not state a section count that drifts as the spec grows", () => {
		const m = /.*\d+節.*/.exec(skill);
		assert.equal(m, null, `section count found: ${m?.[0]}`);
	});
});

// SKILL.md is the only frontmatter reference most readers open. A reader
// who takes `boundary:` for a complete table is surprised when an unmapped
// ID is matched by identity and raises V033 / V034 (spec [[SPEC_subflow_boundary_constraint]]).
describe("pfdsl skill: the boundary: field comment", () => {
	it("says unmapped boundary IDs are matched to the child by identity", () => {
		const line = skill.split("\n").find((l) => /^\s*boundary:/.test(l));
		assert.ok(line, "boundary: line not found");
		assert.match(line, /同じ ID/);
	});
});
