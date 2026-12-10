import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
	computeManifestAggregateHash,
	readPluginIdentity,
} from "../../.claude/skills/pfd-ops/scripts/plugin-version-check.mjs";

let tmp;

beforeEach(() => {
	tmp = mkdtempSync(join(tmpdir(), "plugin-version-check-"));
});

afterEach(() => {
	rmSync(tmp, { recursive: true, force: true });
});

function writeFile(root, relPath, content) {
	const full = join(root, ...relPath.split("/"));
	mkdirSync(join(full, ".."), { recursive: true });
	writeFileSync(full, content);
}

function hexOf(seed) {
	return createHash("sha256").update(seed).digest("hex");
}

/** @param {{path: string, hex: string}[]} entries */
function manifestText(entries) {
	return `${entries.map(({ hex, path }) => `${hex}  ${path}`).join("\n\n")}\n`;
}

describe("computeManifestAggregateHash", () => {
	it("identifies the same entries across path order and checkout line endings", () => {
		const a = { path: "a.md", hex: hexOf("a") };
		const b = { path: "b.md", hex: hexOf("b") };
		// Existing installs use the pre-#1264 path-ordered aggregate for this bundle.
		const expected =
			"a368ac3f49fe890f9073fda18bb82c467a4d3dae8b1e41402a71c3b1a6de51d0";
		for (const entries of [
			[a, b],
			[b, a],
		]) {
			const text = manifestText(entries);
			assert.equal(computeManifestAggregateHash(text), expected);
			assert.equal(
				computeManifestAggregateHash(text.replaceAll("\n", "\r\n")),
				expected,
			);
		}
	});

	it("returns null for an empty manifest", () => {
		assert.equal(computeManifestAggregateHash(""), null);
	});

	it("returns null for a manifest with a non-blank separator line", () => {
		const bad = `${hexOf("a")}  a.md\nnot blank\n${hexOf("b")}  b.md\n`;
		assert.equal(computeManifestAggregateHash(bad), null);
	});

	it("returns null for a duplicate path", () => {
		const hex = hexOf("a");
		const bad = `${hex}  a.md\n\n${hex}  a.md\n`;
		assert.equal(computeManifestAggregateHash(bad), null);
	});

	it("returns null for an empty path", () => {
		const bad = `${hexOf("a")}  \n`;
		assert.equal(computeManifestAggregateHash(bad), null);
	});

	it("rejects digests with the wrong length, case or alphabet", () => {
		for (const digest of [
			"a".repeat(63),
			"a".repeat(65),
			"A".repeat(64),
			"g".repeat(64),
		]) {
			assert.equal(
				computeManifestAggregateHash(`${digest}  a.md\n`),
				null,
				digest,
			);
		}
	});

	it("returns null when the digest and path are not separated by two spaces", () => {
		const bad = `${hexOf("a")} a.md\n`;
		assert.equal(computeManifestAggregateHash(bad), null);
	});
});

describe("readPluginIdentity", () => {
	it("reads the version and bundle aggregate hash of a Claude Code plugin", () => {
		const pluginRoot = join(tmp, "claude-plugin-root");
		const text = manifestText([{ hex: hexOf("a"), path: "a.md" }]);
		writeFile(
			pluginRoot,
			".claude-plugin/plugin.json",
			JSON.stringify({ version: "0.2.0" }),
		);
		writeFile(pluginRoot, ".claude-plugin/bundle-manifest.sha256", text);

		assert.deepEqual(readPluginIdentity(pluginRoot), {
			version: "0.2.0",
			bundleHash: computeManifestAggregateHash(text),
		});
	});

	it("leaves the bundle hash null when the Claude Code plugin has no bundle manifest", () => {
		const pluginRoot = join(tmp, "claude-plugin-no-manifest");
		writeFile(
			pluginRoot,
			".claude-plugin/plugin.json",
			JSON.stringify({ version: "0.2.0" }),
		);

		assert.deepEqual(readPluginIdentity(pluginRoot), {
			version: "0.2.0",
			bundleHash: null,
		});
	});

	// The Codex plugin carries no bundle manifest, so its identity is the version alone.
	it("reads the version of a Codex plugin from .codex-plugin/plugin.json", () => {
		const pluginRoot = join(tmp, "codex-plugin-root");
		writeFile(
			pluginRoot,
			".codex-plugin/plugin.json",
			JSON.stringify({ version: "0.3.1" }),
		);

		assert.deepEqual(readPluginIdentity(pluginRoot), {
			version: "0.3.1",
			bundleHash: null,
		});
	});

	it("returns null when neither plugin manifest exists (repo-local run)", () => {
		const pluginRoot = join(tmp, "no-plugin");
		mkdirSync(pluginRoot, { recursive: true });

		assert.equal(readPluginIdentity(pluginRoot), null);
	});

	it("returns null when the manifest is unparsable or carries no usable version", () => {
		for (const [name, content] of [
			["not-json", "{"],
			["no-version", JSON.stringify({ name: "pfdsl" })],
			["numeric-version", JSON.stringify({ version: 1 })],
			["blank-version", JSON.stringify({ version: "  " })],
		]) {
			const pluginRoot = join(tmp, name);
			writeFile(pluginRoot, ".claude-plugin/plugin.json", content);
			assert.equal(readPluginIdentity(pluginRoot), null, name);
		}
	});
});
