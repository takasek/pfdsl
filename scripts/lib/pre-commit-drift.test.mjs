import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { runDriftGates } from "./pre-commit-drift.mjs";

function gate(id, { trigger = /^src\//, requireDist = [], commands } = {}) {
	return {
		id,
		trigger,
		requireDist,
		commands: commands ?? [["node", [`${id}.mjs`]]],
		hint: `${id} is stale. Regenerate it.`,
	};
}

/**
 * @param {{staged?: string[], stale?: string[], failing?: string[]}} opts
 */
function deps({ staged = ["src/a.js"], stale = [], failing = [] } = {}) {
	const ran = [];
	return {
		ran,
		opts: {
			stagedFiles: staged,
			isDistFresh: (path) => !stale.includes(path),
			runCommand: (file, args) => {
				ran.push([file, args]);
				return !failing.includes(args[0]);
			},
		},
	};
}

describe("runDriftGates", () => {
	it("skips a gate whose trigger matches no staged file", () => {
		const { ran, opts } = deps({ staged: ["docs/x.md"] });
		const result = runDriftGates([gate("alpha")], opts);
		assert.deepEqual(result.failures, []);
		assert.deepEqual(ran, []);
	});

	it("reports failed generation and failed verification in order, then runs later gates", () => {
		const { ran, opts } = deps({
			staged: ["docs/x.md", "src/a.js"],
			failing: ["build.mjs", "diff", "third.mjs"],
		});
		const result = runDriftGates(
			[
				gate("first", {
					commands: [
						["node", ["build.mjs"]],
						["node", ["verify.mjs"]],
					],
				}),
				gate("second", {
					commands: [
						["node", ["generate.mjs"]],
						["git", ["diff", "--quiet", "--", "generated/file with spaces.md"]],
					],
				}),
				gate("third"),
				gate("clean"),
			],
			opts,
		);
		assert.deepEqual(
			result.failures.map(({ id, hint }) => [id, hint]),
			[
				["first", "first is stale. Regenerate it."],
				["second", "second is stale. Regenerate it."],
				["third", "third is stale. Regenerate it."],
			],
		);
		assert.deepEqual(ran, [
			["node", ["build.mjs"]],
			["node", ["generate.mjs"]],
			["git", ["diff", "--quiet", "--", "generated/file with spaces.md"]],
			["node", ["third.mjs"]],
			["node", ["clean.mjs"]],
		]);
	});

	it("runs a gate only with fresh build dependencies and identifies the stale one", () => {
		const core = "packages/core/dist/index.js";
		const exporter = "packages/graphviz-exporter/dist/index.js";
		const cli = "packages/cli/dist/cli.js";
		const gates = [
			gate("samples", { requireDist: [core, exporter] }),
			gate("other", { requireDist: [cli] }),
		];
		const ready = deps();
		const readyResult = runDriftGates(gates, ready.opts);
		assert.deepEqual(readyResult.failures, []);
		assert.deepEqual(readyResult.notes, []);
		assert.deepEqual(ready.ran, [
			["node", ["samples.mjs"]],
			["node", ["other.mjs"]],
		]);
		for (const [path, remainingCommand] of [
			[core, "other.mjs"],
			[exporter, "other.mjs"],
			[cli, "samples.mjs"],
		]) {
			const { ran, opts } = deps({ stale: [path] });
			const { failures, notes } = runDriftGates(gates, opts);
			assert.deepEqual(failures, []);
			assert.deepEqual(ran, [["node", [remainingCommand]]]);
			assert.equal(notes.length, 1);
			assert.ok(notes[0].includes(path), notes[0]);
		}
	});
});
