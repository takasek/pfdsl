import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { parse } from "yaml";
import { GEN_INSTALL_OUTPUT } from "./gen-plugin-outputs.mjs";

for (const [workflow, jobName, generate, check] of [
	[
		"check-gen-plugin",
		"gen-plugin",
		["make", "gen-plugin"],
		["node", "scripts/check-generated-drift.mjs", "--gen-plugin", "ci"],
	],
	[
		"check-pfd-ops-sync",
		"sync-check",
		["node", "scripts/gen-install.mjs"],
		["node", "scripts/check-generated-drift.mjs", "--", GEN_INSTALL_OUTPUT],
	],
]) {
	it(`${workflow} regenerates its outputs and fails CI on generator or drift errors`, (t) => {
		const path = new URL(
			`../../.github/workflows/${workflow}.yml`,
			import.meta.url,
		);
		const workflowConfig = parse(readFileSync(path, "utf8"));
		const job = workflowConfig.jobs[jobName];
		assert.equal(job["continue-on-error"] ?? false, false);
		const steps = job.steps.filter(
			({ run }) =>
				run?.includes(generate.join(" ")) ||
				run?.includes("scripts/check-generated-drift.mjs"),
		);
		const bin = mkdtempSync(join(tmpdir(), "workflow-drift-check-"));
		t.after(() => rmSync(bin, { recursive: true, force: true }));
		const recorder = `#!${process.execPath}
const { basename } = require("node:path");
const call = JSON.stringify([basename(process.argv[1]), ...process.argv.slice(2)]);
console.log("CALL " + call);
process.exitCode = call === process.env.FAIL_CALL ? 1 : 0;
`;
		for (const executable of ["make", "node"]) {
			writeFileSync(join(bin, executable), recorder, { mode: 0o755 });
		}
		for (const [fail, expectedCalls, expectedSuccess] of [
			[null, [generate, check], true],
			[generate, [generate], false],
			[check, [generate, check], false],
		]) {
			const calls = [];
			let status = 0;
			for (const step of steps) {
				const shell =
					step.shell ??
					job.defaults?.run?.shell ??
					workflowConfig.defaults?.run?.shell ??
					"bash";
				const run = spawnSync(`/bin/${shell}`, ["-e", "-c", step.run], {
					cwd: bin,
					encoding: "utf8",
					env: { PATH: bin, FAIL_CALL: JSON.stringify(fail) },
				});
				assert.ifError(run.error);
				assert.equal(run.signal, null);
				calls.push(
					...run.stdout
						.split("\n")
						.filter((line) => line.startsWith("CALL "))
						.map((line) => JSON.parse(line.slice(5))),
				);
				status = run.status;
				if (status !== 0 && !step["continue-on-error"]) break;
				status = 0;
			}
			assert.deepEqual(calls, expectedCalls, JSON.stringify(fail));
			assert.equal(status === 0, expectedSuccess, JSON.stringify(fail));
		}
	});
}
