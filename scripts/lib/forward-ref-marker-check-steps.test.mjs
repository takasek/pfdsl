import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { runForwardRefMarkerCheck } from "./forward-ref-marker-check-steps.mjs";

const texts = {
	"plan.md": "planned: [[SPEC_foo?]] later",
	"spec.md": "## Heading (SPEC_foo)",
};
const readFile = (file) => texts[file];

describe("runForwardRefMarkerCheck", () => {
	for (const [label, args, listFiles] of [
		["file discovery", [], () => ["plan.md", "spec.md"]],
		[
			"explicit paths outside a Git repository",
			["plan.md", "spec.md"],
			() => {
				throw new Error("No Git repository");
			},
		],
	]) {
		it(`resolves the marker across files selected by ${label}`, () => {
			const result = runForwardRefMarkerCheck({
				args,
				listFiles,
				readFile,
			});
			assert.match(result.lines[0], /1 forward-ref marker/);
			assert.match(
				result.lines[1],
				/id "SPEC_foo": forward-ref at plan\.md:1 <- implements at spec\.md:1/,
			);
		});
	}

	it("keeps a marker unresolved when its implementation is outside the requested files", () => {
		const result = runForwardRefMarkerCheck({
			args: ["plan.md"],
			listFiles: () => Object.keys(texts),
			readFile,
		});
		assert.equal(result.lines.length, 1);
		assert.match(result.lines[0], /no resolved/i);
	});

	it("reports an empty file list without any marker locations", () => {
		const result = runForwardRefMarkerCheck({
			args: [],
			listFiles: () => [],
			readFile,
		});
		assert.equal(result.lines.length, 1);
		assert.match(result.lines[0], /no resolved/i);
	});
});
