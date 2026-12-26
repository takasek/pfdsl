import assert from "node:assert/strict";
import { test } from "node:test";
import { runDocExamplesCheck } from "./doc-examples-steps.mjs";

test("succeeds when no document has an example to validate", () => {
	const { exitCode, messages } = runDocExamplesCheck({
		files: ["intro.md"],
		readFile: () => "Welcome",
		exec: () => assert.fail("no example to check"),
	});
	assert.equal(exitCode, 0);
	assert.ok(
		messages.some(
			({ stream, text }) => stream === "log" && /0 block.*1 file/.test(text),
		),
	);
});

test("validates every example and ignores files without examples", () => {
	const texts = {
		"intro.md": "Welcome",
		"guide.md": "```pfdsl\na >> b\n```\n```pfdsl\nb -> c\n```",
	};
	const checked = [];
	const result = runDocExamplesCheck({
		files: Object.keys(texts),
		readFile: (path) => texts[path],
		exec: ({ content }) => {
			checked.push(content);
			return { status: 0 };
		},
	});
	assert.deepEqual(checked, ["a >> b", "b -> c"]);
	assert.equal(result.exitCode, 0);
	assert.ok(
		result.messages.some(
			({ stream, text }) => stream === "log" && /2 block.*2 file/.test(text),
		),
	);
});

test("identifies an unreadable file and the underlying error", () => {
	const result = runDocExamplesCheck({
		files: ["missing.md"],
		readFile: () => {
			throw new Error("ENOENT");
		},
		exec: () => assert.fail("no example could be read"),
	});
	assert.equal(result.exitCode, 1);
	const errors = result.messages
		.filter(({ stream }) => stream === "error")
		.map(({ text }) => text)
		.join("\n");
	assert.match(errors, /missing\.md/);
	assert.match(errors, /ENOENT/);
});

test("reports both failed blocks at their source lines and forwards their diagnostics", () => {
	const texts = {
		"a.md": "# Guide\n```pfdsl\nfirst bad example\n```",
		"b.md": "```pfdsl\na >> b\n```\n\n```pfdsl\nsecond bad example\n```",
	};
	const results = {
		"first bad example": {
			status: 1,
			stdout: "first detail",
			stderr: "first cause",
		},
		"a >> b": { status: 0 },
		"second bad example": { status: 1, stderr: "second cause" },
	};
	const { exitCode, messages } = runDocExamplesCheck({
		files: Object.keys(texts),
		readFile: (path) => texts[path],
		exec: ({ content }) => results[content],
	});
	assert.equal(exitCode, 1);
	const details = [];
	for (const { stream, text } of messages) {
		if (stream === "stdout" || stream === "stderr")
			details.push([stream, text]);
		if (stream === "error") {
			const location = text.match(/\b[\w.-]+\.md:\d+\b/);
			if (location) details.push(["error", location[0]]);
		}
	}
	assert.deepEqual(details, [
		["error", "a.md:2"],
		["stdout", "first detail"],
		["stderr", "first cause"],
		["error", "b.md:5"],
		["stderr", "second cause"],
	]);
	assert.ok(
		messages.some(
			({ stream, text }) => stream === "error" && /2 block.*failed/.test(text),
		),
	);
	assert.ok(
		messages.some(
			({ stream, text }) => stream === "log" && /3 block.*2 file/.test(text),
		),
	);
});
