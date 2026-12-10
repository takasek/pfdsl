import assert from "node:assert/strict";
import {
	mkdirSync,
	mkdtempSync,
	rmSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { isDistStale } from "./dist-freshness.mjs";

describe("isDistStale", () => {
	let root;

	beforeEach(() => {
		root = mkdtempSync(join(tmpdir(), "dist-freshness-"));
		mkdirSync(join(root, "src"), { recursive: true });
		mkdirSync(join(root, "dist"), { recursive: true });
	});

	afterEach(() => {
		rmSync(root, { recursive: true, force: true });
	});

	it("is stale when the dist file does not exist", () => {
		writeFileSync(join(root, "src", "index.ts"), "x");
		assert.equal(isDistStale(join(root, "dist", "cli.js")), true);
	});

	it("is stale only after a source becomes newer than the bundle", () => {
		const dist = join(root, "dist", "cli.js");
		const nested = join(root, "src", "nested", "deeper");
		mkdirSync(nested, { recursive: true });
		const sources = [
			join(root, "src", "index.ts"),
			join(root, "src", "render.ts"),
			join(nested, "layout.ts"),
		];
		const beforeBuild = new Date("2020-01-01T00:00:00Z");
		const built = new Date("2020-01-02T00:00:00Z");
		const afterBuild = new Date("2020-01-03T00:00:00Z");
		for (const path of [dist, ...sources]) {
			writeFileSync(path, "x");
			utimesSync(path, beforeBuild, beforeBuild);
		}
		utimesSync(dist, built, built);
		// A directory timestamp does not make unchanged file contents newer.
		const directories = [
			join(root, "src"),
			join(root, "src", "nested"),
			nested,
		];
		for (const dir of directories) utimesSync(dir, afterBuild, afterBuild);
		assert.equal(isDistStale(dist), false);
		for (const dir of directories) utimesSync(dir, beforeBuild, beforeBuild);
		for (const path of sources) {
			utimesSync(path, built, built);
			assert.equal(isDistStale(dist), false, `built alongside ${path}`);
			utimesSync(path, afterBuild, afterBuild);
			assert.equal(isDistStale(dist), true, `updated ${path}`);
			utimesSync(path, beforeBuild, beforeBuild);
		}
	});

	it("is fresh when the sibling src/ directory does not exist", () => {
		rmSync(join(root, "src"), { recursive: true, force: true });
		const distFile = join(root, "dist", "cli.js");
		writeFileSync(distFile, "y");
		assert.equal(isDistStale(distFile), false);
	});

	// #771: a relative path was resolved against process.cwd(), so a caller
	// running from anywhere but the repository root asked about a dist file
	// under *that* directory. It is absent there, so the answer was "stale",
	// and every gate reading that dist was skipped with a note and exit 0 —
	// the check not running is indistinguishable from it passing. Refusing
	// the relative form turns that into a crash at the offending call site.
	it("refuses a relative path rather than resolving it against the cwd", () => {
		assert.throws(
			() => isDistStale("packages/cli/dist/cli.js"),
			/absolute path/,
		);
	});
});
