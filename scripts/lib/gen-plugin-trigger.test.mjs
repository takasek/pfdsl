import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { collectModuleClosure } from "./check-script-imports.mjs";
import { GEN_INSTALL_TRIGGER } from "./gen-install-trigger.mjs";
import { GEN_PLUGIN_TRIGGER } from "./gen-plugin-trigger.mjs";

describe("GEN_PLUGIN_TRIGGER", () => {
	it("matches the generated skill documentation and full assembly entry point", () => {
		for (const file of ["docs/quality-guide.md", "scripts/gen-plugin.mjs"]) {
			assert.ok(GEN_PLUGIN_TRIGGER.test(file), file);
		}
	});

	it("matches the Codex assembly sources and generated roots", () => {
		for (const path of [
			"CLAUDE.md",
			".claude/settings.json",
			"scripts/lib/harness-capability-contract.mjs",
			"scripts/lib/harness-source-decoder.mjs",
			"scripts/lib/harness-inventory.mjs",
			"scripts/lib/gen-codex-assets.mjs",
			"scripts/gen-codex-assets.mjs",
			"scripts/lib/root-instructions.mjs",
			"scripts/root-instructions-template/INSTRUCTIONS.md",
			"scripts/repo-agent-template/pfd-implementer.md",
			".claude/agents/pfd-implementer.md",
			"AGENTS.md",
			".agents/skills/pfd-ops/SKILL.md",
			".codex/agents/pfd-implementer.toml",
			".codex/config.toml",
			".codex/hooks.json",
			"plugin/pfdsl-codex/.codex-plugin/plugin.json",
		]) {
			assert.equal(GEN_PLUGIN_TRIGGER.test(path), true, path);
		}
	});

	it("covers generated Claude skills, commands, and agents on disk", () => {
		for (const directory of ["skills", "commands", "agents"]) {
			const dir = new URL(
				`../../scripts/harness-template/${directory}/`,
				import.meta.url,
			);
			for (const entry of readdirSync(dir)) {
				const path = `.claude/${directory}/${entry}${directory === "skills" ? "/SKILL.md" : ""}`;
				assert.ok(GEN_PLUGIN_TRIGGER.test(path), path);
			}
		}
	});

	it("matches packages/cli/package.json", () => {
		assert.equal(GEN_PLUGIN_TRIGGER.test("packages/cli/package.json"), true);
	});

	it("matches a hooks/ path", () => {
		assert.equal(
			GEN_PLUGIN_TRIGGER.test("hooks/managed-issue-reminder-post-tool-use.mjs"),
			true,
		);
	});

	it("does not match an unrelated root-level README.md", () => {
		assert.equal(GEN_PLUGIN_TRIGGER.test("README.md"), false);
	});

	it("does not match an unrelated root-level file", () => {
		assert.equal(GEN_PLUGIN_TRIGGER.test("packages/core/src/index.ts"), false);
	});

	it("matches a hand-edit of the generated side", () => {
		// gen-install-trigger covers its own generated side for the same reason:
		// an edit made there is about to be overwritten, and the drift check is
		// what says so (#666).
		assert.equal(
			GEN_PLUGIN_TRIGGER.test("plugin/pfdsl/skills/pfdsl/references/spec.md"),
			true,
		);
		assert.equal(
			GEN_PLUGIN_TRIGGER.test("plugin/pfdsl/.claude-plugin/plugin.json"),
			true,
		);
		assert.equal(
			GEN_PLUGIN_TRIGGER.test("generated/skills/pfdsl/SKILL.md"),
			true,
		);
	});

	it("matches a hand-edit of .claude-plugin/marketplace.json", () => {
		// Its per-plugin description is generated too (#685), even though the
		// file lives outside plugin/pfdsl/ — same reasoning as the previous test.
		assert.equal(
			GEN_PLUGIN_TRIGGER.test(".claude-plugin/marketplace.json"),
			true,
		);
	});

	it("covers every module the dist-independent assembly imports", () => {
		// The hand-kept alternation above drifts from the code it is supposed to
		// track. Deriving the expectation from the real import closure makes a
		// new dependency fail here rather than ship a stale bundle (#666).
		const root = `${resolve(dirname(fileURLToPath(import.meta.url)), "../..")}/`;
		const closure = [
			...collectModuleClosure("scripts/gen-plugin-dist-independent.mjs"),
		].map((file) => (file.startsWith(root) ? file.slice(root.length) : file));
		assert.ok(closure.length > 0);
		for (const file of closure) {
			// gen-install's own inputs are guarded by GEN_INSTALL_TRIGGER, whose gate
			// is declared first and blocks until install/ is regenerated.
			const covered =
				GEN_PLUGIN_TRIGGER.test(file) || GEN_INSTALL_TRIGGER.test(file);
			assert.ok(covered, `${file} triggers no drift check`);
		}
	});
});
