import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { readLocalBundleAggregateHash } from "../../.claude/skills/pfd-ops/scripts/plugin-version-check.mjs";
import {
	BUNDLE_MANIFEST_RELATIVE_PATH,
	writeBundleManifest,
} from "./bundle-manifest.mjs";

let tmp;

beforeEach(() => {
	tmp = mkdtempSync(join(tmpdir(), "bundle-manifest-"));
});

afterEach(() => {
	rmSync(tmp, { recursive: true, force: true });
});

function writeFile(root, relPath, content) {
	const full = join(root, ...relPath.split("/"));
	mkdirSync(join(full, ".."), { recursive: true });
	writeFileSync(full, content);
}

function readManifest(root) {
	return readFileSync(join(root, BUNDLE_MANIFEST_RELATIVE_PATH), "utf-8");
}

function sha256(content) {
	return createHash("sha256").update(content).digest("hex");
}

describe("writeBundleManifest", () => {
	it("regenerates the sorted list of digests for the current paths and raw bytes", () => {
		const binary = Buffer.from([0, 255, 128]);
		const text = "body\n";
		writeFile(tmp, "a/raw.bin", binary);
		writeFile(tmp, "a.txt", text);
		writeBundleManifest(tmp);
		assert.equal(
			readManifest(tmp),
			`${sha256(text)}  a.txt\n\n${sha256(binary)}  a/raw.bin\n`,
		);

		rmSync(join(tmp, "a.txt"));
		writeFile(tmp, "b.txt", text);
		writeFile(tmp, "c.txt", text);
		writeFile(tmp, "a/raw.bin", "new bytes");
		writeBundleManifest(tmp);
		assert.equal(
			readManifest(tmp),
			`${sha256("new bytes")}  a/raw.bin\n\n${sha256(text)}  b.txt\n\n${sha256(text)}  c.txt\n`,
		);
	});

	it("excludes the manifest it is about to write, so generation is idempotent", () => {
		writeFile(tmp, "skills/pfd-ops/SKILL.md", "body\n");
		writeBundleManifest(tmp);
		const withoutStalePeer = readManifest(tmp);
		// A stale manifest already on disk (from a previous run, or a checkout
		// that predates a change to the bundled files) must not become an input
		// to the next manifest — otherwise regenerating twice in a row without
		// any bundled file changing would still change the output.
		writeFile(
			tmp,
			BUNDLE_MANIFEST_RELATIVE_PATH,
			"0000000000000000000000000000000000000000000000000000000000000000  stale\n",
		);
		writeBundleManifest(tmp);
		assert.equal(readManifest(tmp), withoutStalePeer);
	});
});

describe("writer and reader round trip", () => {
	it("preserves spaces, backslashes and Unicode names in the installed bundle's identity", () => {
		writeFile(tmp, "base.md", "base\n");
		for (const name of ["a.md", "a b.md", "a\\b.md", "é.md", "😀.md", "  a.md"])
			writeFile(tmp, name, "content\n");
		writeBundleManifest(tmp);

		// Compatibility vector for these paths and bytes in the original aggregate format.
		assert.equal(
			readLocalBundleAggregateHash(tmp),
			"59ab5ae2c74aee8760f0140644f7eaa24e8207cb0cb7a0a0b8583f7b590be065",
		);
	});

	for (const [label, name] of [
		["trailing CR", "a.md\r"],
		["embedded CR", "a\rb.md"],
		["LF", "a\nb.md"],
		["U+2028", "a\u2028b.md"],
		["U+2029", "a\u2029b.md"],
	]) {
		it(`refuses a path containing ${label}`, () => {
			writeFile(tmp, name, "content\n");
			assert.throws(() => writeBundleManifest(tmp), /line terminator/);
		});
	}

	it("refuses to write a manifest for a bundle with no files, which the reader could not tell from a truncated one", () => {
		assert.throws(() => writeBundleManifest(tmp), /no files/);
	});
});
