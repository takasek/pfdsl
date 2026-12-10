import assert from "node:assert/strict";
import { test } from "node:test";
import { extractBlocks } from "./doc-examples.mjs";

test("keeps each example's source, opening line, and order", () => {
	const text = [
		"# Examples",
		"```js",
		"42",
		"```",
		"```pfdsl",
		"---",
		"artifact:",
		"  input: {label: Input}",
		"---",
		"input >> plan -> output",
		"```",
		"```pfdsl",
		"output >> build",
		"```",
	].join("\n");
	assert.deepEqual(extractBlocks("guide.md", text), [
		{
			filePath: "guide.md",
			startLine: 5,
			content:
				"---\nartifact:\n  input: {label: Input}\n---\ninput >> plan -> output",
		},
		{ filePath: "guide.md", startLine: 12, content: "output >> build" },
	]);
});

test("nocheck applies to the next block across blank lines and stops at intervening prose", () => {
	const text = [
		"<!-- pfdsl-nocheck -->",
		"```pfdsl",
		"skip adjacent",
		"```",
		"<!-- pfdsl-nocheck -->",
		"",
		"```pfdsl",
		"skip after blank",
		"```",
		"<!-- pfdsl-nocheck -->",
		"Check the following example.",
		"```pfdsl",
		"input >> review",
		"```",
	].join("\n");
	assert.deepEqual(extractBlocks("guide.md", text), [
		{ filePath: "guide.md", startLine: 12, content: "input >> review" },
	]);
});
