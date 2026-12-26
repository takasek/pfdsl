import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { evaluateRecordGate } from "./review-record-gate.mjs";

const emptyTree = execFileSync(
	"git",
	["hash-object", "-t", "tree", "--stdin"],
	{
		input: "",
		encoding: "utf8",
	},
).trim();
const approved = "a".repeat(40);
const latest = "c".repeat(40);
const approvedFiles = ["docs/one.md", "docs/two.md"];
const newFile = "docs/three.md";
const changes = new Map([
	[emptyTree, [...approvedFiles, newFile, "src/cli.ts"]],
	[approved, [newFile, "src/cli.ts"]],
	[latest, []],
	["HEAD", []],
]);

function check(record, threshold) {
	return evaluateRecordGate({
		readRecord: () => record,
		commitExists: (ref) => changes.has(ref) && ref !== emptyTree,
		changedSince: (ref) => changes.get(ref),
		inScope: (path) => path.endsWith(".md"),
		threshold,
	});
}

test("reports only documents changed since the approved revision", () => {
	assert.deepEqual(check({ commit: approved }), {
		ok: false,
		base: approved,
		files: [newFile],
		unreachable: false,
	});
	assert.deepEqual(check({ commit: latest }), {
		ok: true,
		base: latest,
		files: [],
		unreachable: false,
	});
});

test("counts only in-scope changes toward a caller's threshold", () => {
	const below = check({ commit: approved }, 2);
	assert.ok(below.ok);
	assert.deepEqual(below.files, [newFile]);
	assert.equal(check(null, 3).ok, false);
});

test("without a recorded revision, measures all documents against Git's empty tree", () => {
	for (const record of [null, {}, { commit: null }]) {
		assert.deepEqual(check(record), {
			ok: false,
			base: emptyTree,
			files: [...approvedFiles, newFile],
			unreachable: false,
		});
	}
});

test("an unavailable revision blocks approval without producing a list of changed files", () => {
	const absent = "b".repeat(40);
	assert.deepEqual(check({ commit: absent }), {
		ok: false,
		base: absent,
		unreachable: true,
	});
});
