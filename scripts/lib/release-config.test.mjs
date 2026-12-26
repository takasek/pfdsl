import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
	bumpVersionInPackageJson,
	parseReleaseArgs,
	pinMarketplaceSourceToTag,
	RELEASE_KINDS,
	releaseMilestoneCandidateArtifactIds,
	tagName,
} from "./release-config.mjs";

test("parseReleaseArgs requires prepare to carry a version", () => {
	assert.deepEqual(
		parseReleaseArgs(["cli", "prepare", "--version", "0.0.21"]),
		{
			kindArg: "cli",
			phase: "prepare",
			version: "0.0.21",
			commit: undefined,
		},
	);
	assert.throws(
		() => parseReleaseArgs(["cli", "prepare"]),
		/--version is required for prepare/,
	);
	assert.throws(
		() => parseReleaseArgs(["cli", "prepare", "--version", ""]),
		/--version is required for prepare/,
	);
});

test("parseReleaseArgs requires publish to carry a full commit and rejects version", () => {
	const commit = "0123456789abcdef0123456789abcdef01234567";
	assert.deepEqual(parseReleaseArgs(["libs", "publish", "--commit", commit]), {
		kindArg: "libs",
		phase: "publish",
		version: undefined,
		commit,
	});
	assert.throws(
		() => parseReleaseArgs(["libs", "publish", "--version", "0.0.21"]),
		/--version is not allowed for publish/,
	);
	assert.throws(
		() => parseReleaseArgs(["libs", "publish", "--commit", "abc"]),
		/full 40-character commit SHA is required/,
	);
});

test("parseReleaseArgs rejects a missing phase and unknown arguments", () => {
	assert.throws(
		() => parseReleaseArgs(["cli"]),
		/expected release kind and phase/,
	);
	assert.throws(
		() => parseReleaseArgs(["cli", "publish", "--unknown"]),
		/Unknown option/,
	);
});

test("parseReleaseArgs accepts an explicit source config only for CLI publication", () => {
	const args = [
		"cli",
		"publish",
		"--commit",
		"0123456789abcdef0123456789abcdef01234567",
		"--source-config",
		"/settings/wiki.json",
	];
	assert.equal(parseReleaseArgs(args).sourceConfig, "/settings/wiki.json");
	assert.throws(
		() =>
			parseReleaseArgs([
				"cli",
				"prepare",
				"--version",
				"0.0.21",
				"--source-config",
				"/settings/wiki.json",
			]),
		/only.*CLI publish/,
	);
	assert.throws(
		() => parseReleaseArgs(["libs", ...args.slice(1)]),
		/only.*CLI publish/,
	);
});

test("RELEASE_KINDS has the three known kinds with distinct tag prefixes", () => {
	assert.deepEqual(Object.keys(RELEASE_KINDS).sort(), [
		"cli",
		"libs",
		"vscode",
	]);
	const prefixes = Object.values(RELEASE_KINDS).map((k) => k.tagPrefix);
	assert.equal(new Set(prefixes).size, prefixes.length);
});

test("cli kind targets packages/cli/package.json and watches publish-cli.yml", () => {
	assert.deepEqual(RELEASE_KINDS.cli.packages, ["packages/cli/package.json"]);
	assert.equal(RELEASE_KINDS.cli.tagPrefix, "v");
	assert.equal(RELEASE_KINDS.cli.workflow, "publish-cli.yml");
});

test("libs kind targets the three library packages and watches publish-libraries.yml", () => {
	assert.deepEqual(RELEASE_KINDS.libs.packages, [
		"packages/core/package.json",
		"packages/graphviz-exporter/package.json",
		"packages/preview-engine/package.json",
	]);
	assert.equal(RELEASE_KINDS.libs.tagPrefix, "lib-v");
	assert.equal(RELEASE_KINDS.libs.workflow, "publish-libraries.yml");
});

test("vscode kind has no GHA workflow to watch (local vsce packaging instead)", () => {
	assert.deepEqual(RELEASE_KINDS.vscode.packages, [
		"packages/vscode-extension/package.json",
	]);
	assert.equal(RELEASE_KINDS.vscode.tagPrefix, "vscode-v");
	assert.equal(RELEASE_KINDS.vscode.workflow, null);
});

test("bumpVersionInPackageJson rewrites only the version field, preserving key order and trailing newline", () => {
	const before =
		'{\n\t"name": "@pfdsl/cli",\n\t"version": "0.0.17",\n\t"type": "module"\n}\n';
	const after = bumpVersionInPackageJson(before, "0.0.18");
	assert.equal(
		after,
		'{\n\t"name": "@pfdsl/cli",\n\t"version": "0.0.18",\n\t"type": "module"\n}\n',
	);
});

test("tagName concatenates prefix and version", () => {
	assert.equal(tagName(RELEASE_KINDS.cli, "0.0.18"), "v0.0.18");
	assert.equal(tagName(RELEASE_KINDS.libs, "0.0.3"), "lib-v0.0.3");
	assert.equal(tagName(RELEASE_KINDS.vscode, "0.0.14"), "vscode-v0.0.14");
});

test("pinning the marketplace updates the plugin source and preserves its other metadata", () => {
	const destination = {
		source: "git-subdir",
		url: "https://github.com/takasek/pfdsl.git",
		path: "plugin/pfdsl",
		ref: "v0.0.19",
	};
	const entry = { name: "pfdsl", description: "Process Flow DSL" };
	const other = { name: "another-plugin", source: "./another-plugin" };
	for (const source of ["./plugin/pfdsl", { ...destination, ref: "v0.0.18" }]) {
		const before = {
			name: "marketplace",
			plugins: [{ ...entry, source }, other],
		};
		const after = pinMarketplaceSourceToTag(JSON.stringify(before), "v0.0.19");
		assert.deepEqual(JSON.parse(after), {
			name: "marketplace",
			plugins: [{ ...entry, source: destination }, other],
		});
		assert.match(after, /\n\t"plugins"/);
		assert.ok(after.endsWith("\n"));
	}
});

test("release candidates are all outputs of ready processes selected by tag", () => {
	const ready = [
		{ id: "ship_tools", outputs: ["cli", "documentation"] },
		{ id: "publish_cli_old", outputs: ["untagged"] },
		{ id: "ship_extension", outputs: ["extension"] },
	];
	assert.deepEqual(
		releaseMilestoneCandidateArtifactIds(ready, [
			"ship_tools",
			"ship_extension",
			"not_ready",
		]),
		["cli", "documentation", "extension"],
	);
	assert.deepEqual(releaseMilestoneCandidateArtifactIds(ready, []), []);
});
