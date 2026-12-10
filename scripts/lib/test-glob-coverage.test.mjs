import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, matchesGlob, relative, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

import {
	entrypointTestRuns,
	requiredWorkflowCommands,
} from "./test-glob-coverage.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

describe("entrypointTestRuns", () => {
	const packages = [
		{ path: "packages/app", testScript: 'node --test "test/*.test.mjs"' },
		{ path: "packages/library", testScript: "vitest run --coverage" },
	];
	it("includes workspace test scripts at their package working directories", () => {
		assert.deepEqual(
			entrypointTestRuns(
				["pnpm -r test", 'node --test "scripts/*.test.mjs"'],
				packages,
			),
			[["packages/app/test/*.test.mjs"], ["scripts/*.test.mjs"]],
		);
	});
	it("does not credit workspace tests when the entrypoint does not run them", () => {
		assert.deepEqual(
			entrypointTestRuns(
				["pnpm -r build", 'node --test "scripts/*.test.mjs"'],
				packages,
			),
			[["scripts/*.test.mjs"]],
		);
	});
	it("retains duplicate execution paths so the repository check can reject them", () => {
		assert.deepEqual(
			entrypointTestRuns(
				["pnpm -r test", 'node --test "packages/app/test/*.test.mjs"'],
				packages,
			),
			[["packages/app/test/*.test.mjs"], ["packages/app/test/*.test.mjs"]],
		);
	});
});

it("counts only required steps that run the tests and propagate their result", () => {
	const steps = [
		{ run: '# node --test "comment/*.test.mjs"' },
		{ run: 'echo node --test "printed/*.test.mjs"' },
		{ run: 'node --test "masked/*.test.mjs" || true' },
		{ run: 'node --test "skipped/*.test.mjs"', if: false },
		{ run: 'node --test "optional/*.test.mjs"', "continue-on-error": true },
		{ run: 'node --test "--test-name-pattern=absent" "filtered/*.test.mjs"' },
		{ run: 'if false; then\nnode --test "conditional/*.test.mjs"\nfi' },
		{
			run: 'node --test "test/a.test.mjs" "test/*.test.mjs"\nnode --test "next/*.test.mjs"',
		},
	];
	assert.deepEqual(entrypointTestRuns(requiredWorkflowCommands(steps), []), [
		["test/a.test.mjs", "test/*.test.mjs"],
		["next/*.test.mjs"],
	]);
});

describe("the repository's own test globs", () => {
	/** Tracked Node test paths, repo-relative — each must run once per entrypoint. */
	function trackedTestFiles() {
		const stdout = execFileSync(
			"git",
			["ls-files", "*.test.mjs", "*.test.cjs"],
			{
				cwd: root,
				encoding: "utf-8",
			},
		);
		return stdout.split("\n").filter(Boolean);
	}

	const makefile = readFileSync(resolve(root, "Makefile"), "utf-8");
	const recipe = /^test:[^\n]*\n((?:\t[^\n]*\n)*)/m.exec(makefile);
	assert.ok(recipe, "Makefile must declare the test recipe");
	const makeCommands = recipe[1]
		.trim()
		.split("\n")
		.map((line) => line.trim());
	const workflow = parse(
		readFileSync(resolve(root, ".github/workflows/test.yml"), "utf-8"),
	);
	const workflowCommands = requiredWorkflowCommands(workflow.jobs.test.steps);
	const workspacePackages = JSON.parse(
		execFileSync("pnpm", ["-r", "list", "--depth", "-1", "--json"], {
			cwd: root,
			encoding: "utf8",
		}),
	).map(({ path }) => ({
		path: relative(root, path).replaceAll("\\", "/"),
		testScript:
			JSON.parse(readFileSync(resolve(path, "package.json"), "utf8")).scripts
				?.test ?? "",
	}));
	const entrypoints = [
		["make test", makeCommands],
		["CI", workflowCommands],
	].map(([name, commands]) => ({
		name,
		runs: entrypointTestRuns(commands, workspacePackages),
	}));

	for (const { name, runs } of entrypoints) {
		it(`${name} runs every tracked Node test exactly once`, () => {
			const unexpected = trackedTestFiles().flatMap((file) => {
				const count = runs.filter((globs) =>
					globs.some((glob) => matchesGlob(file, glob)),
				).length;
				return count === 1 ? [] : [{ file, runs: count }];
			});
			assert.deepEqual(
				unexpected,
				[],
				`${name}: missing or repeated test files`,
			);
		});
	}
});
