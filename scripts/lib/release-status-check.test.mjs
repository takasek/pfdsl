import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
	commitEverything,
	makeGitRepository,
} from "./git-test-repository.test-helper.mjs";
import {
	compareVersions,
	formatDistributionReviewStatus,
	formatFullReviewStatus,
	formatPluginBundleStatus,
	formatResults,
	formatSpecHistoryStatus,
	latestFullReviewDate,
	needsAction,
	readPluginBundleStatus,
} from "./release-status-check.mjs";
import { git } from "./run-exec.mjs";

describe("compareVersions", () => {
	it("orders numeric version components from major to patch", () => {
		assert.equal(compareVersions("1.2.3", "1.2.3"), "equal");
		for (const [older, newer] of [
			["1.2.9", "1.2.10"],
			["1.9.12", "1.10.1"],
			["9.12.0", "10.0.0"],
		]) {
			assert.equal(compareVersions(older, newer), "published-ahead");
			assert.equal(compareVersions(newer, older), "local-ahead");
		}
	});
});

describe("formatResults", () => {
	it("reports the local and published versions and verdict on each package's own row", () => {
		const results = [
			{
				name: "@pfdsl/cli",
				registry: "npm",
				localVersion: "1.0.3",
				publishedVersion: "1.0.2",
				status: "local-ahead",
			},
			{
				name: "takasek.pfdsl",
				registry: "vscode-marketplace",
				localVersion: "2.0.1",
				publishedVersion: "2.0.4",
				status: "published-ahead",
			},
		];
		const rows = formatResults(results).split("\n");
		assert.equal(rows.length, 2);
		assert.match(
			rows[0],
			/@pfdsl\/cli\s+local=1\.0\.3\s+npm=1\.0\.2\s+! behind\b/,
		);
		assert.match(
			rows[1],
			/takasek\.pfdsl\s+local=2\.0\.1\s+vscode-marketplace=2\.0\.4\s+! published-ahead\b/,
		);
		assert.equal(rows[0].indexOf("local="), rows[1].indexOf("local="));
	});

	it("marks a failed lookup and identifies the registry failure", () => {
		const out = formatResults([
			{
				name: "@pfdsl/cli",
				registry: "npm",
				localVersion: "1.0.0",
				publishedVersion: "error: fetch failed",
				status: "error",
			},
		]);
		assert.match(out, /npm=error: fetch failed\s+! error\b/);
	});

	it("identifies unpublished commits even when the version matches", () => {
		const current = {
			name: "@pfdsl/cli",
			registry: "npm",
			localVersion: "1.0.0",
			publishedVersion: "1.0.0",
			status: "equal",
		};
		assert.match(
			formatResults([current]),
			/@pfdsl\/cli\s+local=1\.0\.0\s+npm=1\.0\.0\s+✓ up-to-date/,
		);
		assert.match(
			formatResults([{ ...current, commitsAhead: 0 }]),
			/up-to-date/,
		);
		assert.match(
			formatResults([{ ...current, commitsAhead: 2 }]),
			/commits-ahead.*2 commit.*needs version bump/,
		);
	});
});

describe("formatPluginBundleStatus", () => {
	it("reports changed plugin output files rather than an npm skill bundle", () => {
		const out = formatPluginBundleStatus({ changedFiles: 3 }, "v0.0.17");
		assert.match(out, /plugin bundle/);
		assert.match(out, /3 file/);
		assert.match(out, /v0\.0\.17/);
		assert.match(out, /needs plugin release/);
		assert.doesNotMatch(out, /@pfdsl\/cli|\.claude\/skills/);
	});

	it("shows up-to-date when commitCount is 0", () => {
		const out = formatPluginBundleStatus({ changedFiles: 0 }, "v0.0.17");
		assert.match(out, /up-to-date/);
		assert.match(out, /v0\.0\.17/);
		assert.doesNotMatch(out, /commits-ahead/);
	});

	it("reports unknown when no release tag or comparison is available", () => {
		const out = formatPluginBundleStatus(
			{ changedFiles: null, error: "no release tag" },
			null,
		);
		assert.match(out, /unknown.*no release tag/);
		assert.doesNotMatch(out, /up-to-date/);
	});
});

describe("readPluginBundleStatus", () => {
	it("counts changes to both committed plugin trees since the tag and ignores reverted changes", (t) => {
		const root = makeGitRepository({ prefix: "release-plugin-status-" });
		t.after(() => rmSync(root, { recursive: true, force: true }));
		const runGit = (args) => git(args, { cwd: root });
		for (const dir of ["plugin/pfdsl", "plugin/pfdsl-codex"])
			mkdirSync(join(root, dir), { recursive: true });
		const paths = ["plugin/pfdsl/command.md", "plugin/pfdsl-codex/command.md"];
		for (const path of paths) writeFileSync(join(root, path), "released");
		commitEverything(root);
		runGit(["tag", "v0.1.0"]);

		for (const path of paths) writeFileSync(join(root, path), "changed");
		writeFileSync(join(root, "notes.md"), "outside the plugin");
		commitEverything(root);
		runGit(["tag", "vscode-v0.2.0"]);
		assert.equal(readPluginBundleStatus(runGit, "v0.1.0").changedFiles, 2);
		assert.equal(
			readPluginBundleStatus(runGit, "vscode-v0.2.0").changedFiles,
			0,
		);

		for (const path of paths) writeFileSync(join(root, path), "released");
		commitEverything(root);
		writeFileSync(join(root, paths[0]), "uncommitted local edit");
		assert.equal(readPluginBundleStatus(runGit, "v0.1.0").changedFiles, 0);
	});
	it("preserves missing-tag and Git failures as unknown", (t) => {
		const withoutTag = t.mock.fn(() => {
			throw new Error("must not run");
		});
		assert.equal(readPluginBundleStatus(withoutTag, null).changedFiles, null);
		assert.equal(withoutTag.mock.callCount(), 0);
		const result = readPluginBundleStatus(() => {
			throw new Error("bad ref");
		}, "v0.1.0");
		assert.equal(result.changedFiles, null);
		assert.match(result.error, /bad ref/);
	});
});

describe("formatDistributionReviewStatus", () => {
	it("reports how many bundled prompts are past their review", () => {
		const out = formatDistributionReviewStatus({
			record: {
				commit: "abcdef1234567890abcdef1234567890abcdef12",
				date: "2026-08-01",
			},
			unreviewedCount: 3,
		});
		assert.match(out, /3 file/);
		assert.match(out, /abcdef1/);
		assert.match(out, /2026-08-01/);
	});

	it("says the bundle has never been reviewed when there is no record", () => {
		const out = formatDistributionReviewStatus({
			record: { commit: null },
			unreviewedCount: 22,
		});
		assert.match(out, /never reviewed/);
		assert.match(out, /22 file/);
	});

	it("shows current when nothing has moved", () => {
		const out = formatDistributionReviewStatus({
			record: { commit: "a".repeat(40), date: "2026-08-01" },
			unreviewedCount: 0,
		});
		assert.match(out, /✓/);
		assert.doesNotMatch(out, /file\(s\) unreviewed/);
	});
});

describe("formatSpecHistoryStatus", () => {
	it("shows current when spec-history.md documents the spec version", () => {
		const out = formatSpecHistoryStatus({
			ok: true,
			message: "docs/spec/spec-history.md documents v0.0.17.",
		});
		assert.match(out, /✓/);
		assert.match(out, /v0\.0\.17/);
	});

	it("flags a missing changelog entry", () => {
		const out = formatSpecHistoryStatus({
			ok: false,
			message:
				"docs/spec/spec.md is at v0.0.18, but docs/spec/spec-history.md has no changelog\nentry mentioning it.",
		});
		assert.match(out, /!/);
		assert.match(out, /v0\.0\.18/);
	});
});

describe("latestFullReviewDate", () => {
	it("takes the newest full-mode log", () => {
		const files = [
			"2026-07-01-full.md",
			"2026-08-01-diff.md",
			"2026-07-20-full.md",
			"reviewed.json",
		];
		assert.equal(latestFullReviewDate(files), "2026-07-20");
	});

	it("is null when no full review has been run", () => {
		assert.equal(latestFullReviewDate(["2026-08-01-diff.md"]), null);
	});
});

describe("formatFullReviewStatus", () => {
	it("names the date of the last full review", () => {
		assert.match(formatFullReviewStatus("2026-07-20"), /2026-07-20/);
	});

	it("says so when a full review has never been run", () => {
		// Manual-only by design, so this line is the whole reminder that it
		// exists — the dormancy ADR-0029 fell into started exactly this way.
		assert.match(formatFullReviewStatus(null), /never run/);
	});
});

describe("needsAction", () => {
	const currentPackage = { status: "equal", commitsAhead: 0 };
	const currentGate = { ok: true };
	const current = {
		results: [currentPackage],
		pluginChangedFiles: 0,
		gates: [currentGate],
	};

	it("is false when all release checks are current", () => {
		assert.equal(needsAction(current), false);
	});

	it("reports pending work in any package", () => {
		for (const pending of [
			{ status: "local-ahead" },
			{ status: "error" },
			{ status: "equal", commitsAhead: 2 },
		]) {
			assert.equal(
				needsAction({ ...current, results: [currentPackage, pending] }),
				true,
				JSON.stringify(pending),
			);
		}
	});

	it("reports a failed or undecided gate after a successful one", () => {
		for (const gate of [{ ok: false }, {}])
			assert.equal(
				needsAction({ ...current, gates: [currentGate, gate] }),
				true,
				JSON.stringify(gate),
			);
	});

	it("reports changed plugins and unknown plugin status", () => {
		assert.equal(needsAction({ ...current, pluginChangedFiles: 2 }), true);
		assert.equal(needsAction({ ...current, pluginChangedFiles: null }), true);
	});
});
