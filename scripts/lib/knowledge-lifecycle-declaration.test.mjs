import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

// The independent knowledge-audit adoption declaration is a discrete switch plus a list,
// so it lives in the git-managed .pfdsl/config.json under the key
// `knowledgeLifecycleAudit`: {"mode": "adopt" | "decline", "targets": [...]}.
// Prose in the binding is never a declaration, and the two earlier line
// forms are not recognized. The SKILL, the scaffold and this repo's config
// must agree on the literal key.
const KEY = "knowledgeLifecycleAudit";
const CONFIG_PATH = ".pfdsl/config.json";
const RETIRED_LINES =
	/^(knowledge-lifecycle-audit|知識成果物ライフサイクル監査):/m;

const read = (path) => readFileSync(path, "utf8");
const scaffoldBinding = read(
	".claude/skills/pfd-ops/references/scaffold/bindings/pfd-knowledge-audit.md",
);
const repoBinding = read(".pfdsl/bindings/pfd-knowledge-audit.md");
const scaffoldConfig = JSON.parse(
	read(".claude/skills/pfd-ops/references/scaffold/config.json"),
);
const repoConfig = JSON.parse(read(CONFIG_PATH));

describe("independent knowledge-audit declaration in .pfdsl/config.json", () => {
	it("scaffold config declines the D layer", () => {
		assert.deepEqual(scaffoldConfig, { [KEY]: { mode: "decline" } });
	});

	it("this repo's config adopts with non-empty string targets", () => {
		const declaration = repoConfig[KEY];
		assert.equal(declaration.mode, "adopt");
		assert.ok(Array.isArray(declaration.targets));
		assert.ok(declaration.targets.length > 0);
		for (const target of declaration.targets) {
			assert.equal(typeof target, "string");
			assert.notEqual(target.trim(), "");
		}
	});

	it("this repo's config keeps the existing sweep opt-in", () => {
		assert.equal(repoConfig.sweepCompletedChains.enabled, true);
	});

	it("neither binding carries a retired declaration line", () => {
		assert.doesNotMatch(scaffoldBinding, RETIRED_LINES);
		assert.doesNotMatch(repoBinding, RETIRED_LINES);
	});
});
