import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

describe("pr diff images workflow", () => {
	it("validates the PR number and publishes only its replacement images", (t) => {
		const workflow = parse(
			readFileSync(
				resolve(root, ".github/workflows/pr-diff-images.yml"),
				"utf8",
			),
		);
		const step = workflow.jobs["attach-diff-images"].steps.find(
			(candidate) => candidate.name === "Push SVG artifacts to ci-image-store",
		);
		assert.ok(step);
		const command = step.run;
		// Stop at the first Git operation and make external tools unavailable.
		const runUntilGit = (number) =>
			spawnSync("/bin/bash", ["-eu", "-c", `git() { exit 75; }\n${command}`], {
				env: { PR_NUMBER: number, DIAGRAMS_REPO_TOKEN: "", PATH: "/dev/null" },
				encoding: "utf8",
			});
		const rejected = runUntilGit("12x");
		assert.equal(rejected.status, 1, rejected.stderr);
		assert.match(rejected.stderr, /12x/);

		const workspace = mkdtempSync(join(tmpdir(), "pr-diff-images-"));
		t.after(() => rmSync(workspace, { recursive: true, force: true }));
		const store = join(workspace, "remote");
		const env = {
			PATH: process.env.PATH,
			HOME: workspace,
			GIT_CONFIG_NOSYSTEM: "1",
			GIT_CONFIG_GLOBAL: "/dev/null",
			GIT_ALLOW_PROTOCOL: "file",
			GIT_CONFIG_COUNT: "1",
			GIT_CONFIG_KEY_0: `url.${store}.insteadOf`,
			GIT_CONFIG_VALUE_0:
				"https://x-access-token:fixture@github.com/takasek/ci-image-store.git",
			DIAGRAMS_REPO_TOKEN: "fixture",
			PR_NUMBER: "12",
		};
		const git = (...args) =>
			execFileSync("git", ["-C", store, ...args], {
				env,
				encoding: "utf8",
			}).trim();
		for (const [path, content] of [
			["remote/pfdsl/pr-12/old.svg", "obsolete"],
			["remote/pfdsl/pr-13/keep.svg", "other PR"],
			["docs/diagrams/pr-12/new.svg", "replacement"],
		]) {
			const file = join(workspace, path);
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, content);
		}
		git("init", "-q", "-b", "main");
		git("config", "receive.denyCurrentBranch", "updateInstead");
		git("add", ".");
		git(
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.invalid",
			"commit",
			"-qm",
			"Seed old images",
		);
		const before = git("rev-parse", "HEAD");
		// Redirect the runner's fixed checkout to this test's private workspace.
		const script = command.replaceAll("/tmp/ci-image-store", "ci-image-store");
		const result = spawnSync("/bin/bash", ["-eu", "-c", script], {
			cwd: workspace,
			env,
			encoding: "utf8",
		});
		assert.equal(result.status, 0, result.stderr);
		assert.deepEqual(
			git("diff", "--no-renames", "--name-status", before, "HEAD").split("\n"),
			["A\tpfdsl/pr-12/new.svg", "D\tpfdsl/pr-12/old.svg"],
		);
		assert.equal(git("show", "HEAD:pfdsl/pr-12/new.svg"), "replacement");
		assert.equal(git("show", "HEAD:pfdsl/pr-13/keep.svg"), "other PR");
	});
});
