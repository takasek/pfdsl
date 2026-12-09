import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	canonicalSourceOf,
	DISTRIBUTION_ROOTS,
	diffBase,
	EMPTY_TREE,
	formatGateFailure,
	inScope,
	runDistributionReviewCheck,
	SCOPE_EXCLUSIONS,
	unreviewedFiles,
} from "./distribution-review.mjs";
import { DISTRIBUTION_ROOTS as SHARED_DISTRIBUTION_ROOTS } from "./distribution-roots.mjs";
import { codexCommandSkillName, PLUGIN_COMMAND_FILES } from "./gen-plugin.mjs";
import { git } from "./run-exec.mjs";

describe("inScope", () => {
	it("declares both plugin roots as the review diff boundary", () => {
		assert.strictEqual(DISTRIBUTION_ROOTS, SHARED_DISTRIBUTION_ROOTS);
		assert.deepEqual(DISTRIBUTION_ROOTS, [
			"plugin/pfdsl",
			"plugin/pfdsl-codex",
		]);
	});
	it("takes a distributed prompt", () => {
		assert.equal(inScope("plugin/pfdsl/skills/pfd-ops/SKILL.md"), true);
		assert.equal(inScope("plugin/pfdsl-codex/skills/pfd-ops/SKILL.md"), true);
		assert.equal(inScope("plugin/pfdsl/commands/pfd-cycle.md"), true);
		assert.equal(inScope("plugin/pfdsl/agents/pfd-lens.md"), true);
	});

	it("leaves out what is not markdown", () => {
		assert.equal(inScope("plugin/pfdsl/.claude-plugin/plugin.json"), false);
		assert.equal(
			inScope("plugin/pfdsl/hooks/managed-issue-reminder-post-tool-use.mjs"),
			false,
		);
		assert.equal(
			inScope("plugin/pfdsl/skills/pfd-ops/references/scaffold/roadmap.pfdsl"),
			false,
		);
	});

	it("leaves out anything outside the distributed tree", () => {
		assert.equal(
			inScope("scripts/harness-template/skills/pfd-ops/SKILL.md"),
			false,
		);
		assert.equal(inScope("docs/quality-guide.md"), false);
	});

	it("leaves out the three generated references", () => {
		for (const path of Object.keys(SCOPE_EXCLUSIONS)) {
			assert.equal(inScope(path), false, path);
		}
	});

	it("names a reason for every exclusion, so the boundary stays arguable", () => {
		for (const [path, reason] of Object.entries(SCOPE_EXCLUSIONS)) {
			assert.ok(reason.length > 0, path);
		}
	});
});

describe("canonicalSourceOf", () => {
	// Mirrored trees keep their path and only move root; rendered files point at
	// what they are rendered from, which for the two aggregates is a directory.
	const PAIRS = [
		[
			"plugin/pfdsl/skills/pfd-ops/references/architecture.md",
			"scripts/harness-template/skills/pfd-ops/references/architecture.md",
		],
		[
			"plugin/pfdsl/commands/pfd-cycle.md",
			"scripts/harness-template/commands/pfd-cycle.md",
		],
		[
			"plugin/pfdsl/agents/pfd-lens.md",
			"scripts/harness-template/agents/pfd-lens.md",
		],
		[
			"plugin/pfdsl/hooks/managed-issue-reminder-post-tool-use.mjs",
			"hooks/managed-issue-reminder-post-tool-use.mjs",
		],
		["plugin/pfdsl/skills/pfdsl/SKILL.md", "scripts/skill-template/SKILL.md"],
		["plugin/pfdsl/skills/pfdsl/references/spec.md", "docs/spec/spec.md"],
		[
			"plugin/pfdsl/skills/pfdsl/references/quality-guide.md",
			"docs/quality-guide.md",
		],
		[
			"plugin/pfdsl/skills/pfdsl/references/review-perspectives.md",
			"docs/review-perspectives.md",
		],
		["plugin/pfdsl/skills/pfdsl/references/examples.md", "docs/examples/"],
		["plugin/pfdsl/skills/pfdsl/references/samples.md", "docs/samples/"],
		["plugin/pfdsl-codex/GENERATED.md", "scripts/lib/gen-plugin.mjs"],
	];

	for (const [dist, canonical] of PAIRS) {
		it(`maps ${dist} to ${canonical}`, () => {
			assert.equal(canonicalSourceOf(dist), canonical);
		});
	}

	for (const source of PLUGIN_COMMAND_FILES) {
		const dist = `plugin/pfdsl-codex/skills/${codexCommandSkillName(source)}/SKILL.md`;
		const canonical = `scripts/harness-template/commands/${source}`;
		it(`maps generated Codex command skill ${dist} to ${canonical}`, () => {
			assert.equal(canonicalSourceOf(dist), canonical);
		});
	}

	it("refuses a distributed file it has no origin for", () => {
		// A new bundled file with no known canonical source is a gap in this
		// map, not a file to review in place: reviewers would be sent to edit a
		// generated copy that the next `make gen-plugin` overwrites.
		assert.throws(
			() => canonicalSourceOf("plugin/pfdsl/skills/pfd-new/SKILL.md"),
			/no canonical source/,
		);
	});
});

describe("the map against the bundle that actually ships", () => {
	const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
	const bundled = git(
		["ls-files", "plugin/pfdsl/**/*.md", "plugin/pfdsl-codex/**/*.md"],
		{ cwd: root },
	)
		.trim()
		.split("\n")
		.filter(Boolean);
	const codexMarkdown = (directory, relative = "") =>
		readdirSync(resolve(directory, relative), { withFileTypes: true }).flatMap(
			(entry) => {
				const path = `${relative}${entry.name}`;
				if (entry.isDirectory()) return codexMarkdown(directory, `${path}/`);
				return path.endsWith(".md") ? [path] : [];
			},
		);

	it("finds markdown in the bundle to check against", () => {
		assert.ok(bundled.length > 0);
	});

	it("resolves every bundled markdown file to a canonical source that exists", () => {
		for (const path of bundled) {
			const canonical = canonicalSourceOf(path);
			assert.ok(
				existsSync(resolve(root, canonical)),
				`${path} → ${canonical} does not exist`,
			);
		}
	});

	it("resolves every generated Codex markdown file to a canonical source", () => {
		for (const relative of codexMarkdown(resolve(root, "plugin/pfdsl-codex"))) {
			const path = `plugin/pfdsl-codex/${relative}`;
			const canonical = canonicalSourceOf(path);
			assert.ok(
				existsSync(resolve(root, canonical)),
				`${path} → ${canonical} does not exist`,
			);
		}
	});

	it("holds out only files the bundle still has", () => {
		// An exclusion for a path that no longer ships is a hole nobody is
		// watching: it would silently widen if that path came back.
		for (const path of Object.keys(SCOPE_EXCLUSIONS)) {
			assert.ok(bundled.includes(path), `${path} is excluded but not bundled`);
		}
	});
});

describe("unreviewedFiles", () => {
	it("keeps only the in-scope paths, in order", () => {
		const changed = [
			"plugin/pfdsl/skills/pfd-retro/SKILL.md",
			"plugin/pfdsl/.claude-plugin/plugin.json",
			"plugin/pfdsl/skills/pfdsl/references/spec.md",
			"plugin/pfdsl/commands/pfd-init.md",
		];
		assert.deepEqual(unreviewedFiles(changed), [
			"plugin/pfdsl/skills/pfd-retro/SKILL.md",
			"plugin/pfdsl/skills/pfdsl/references/spec.md",
			"plugin/pfdsl/commands/pfd-init.md",
		]);
	});

	it("is empty when nothing distributed changed", () => {
		assert.deepEqual(
			unreviewedFiles(["packages/cli/src/cli.ts", "docs/adr/README.md"]),
			[],
		);
	});
});

describe("diffBase", () => {
	it("uses the recorded commit", () => {
		assert.equal(diffBase({ commit: "a".repeat(40) }), "a".repeat(40));
	});

	it("falls back to the empty tree when nothing has been reviewed yet", () => {
		// So the first diff-mode run is a full review by construction, with no
		// placeholder hash standing in for content nobody has read.
		assert.equal(diffBase({ commit: null }), EMPTY_TREE);
		assert.equal(diffBase({}), EMPTY_TREE);
	});
});

describe("formatGateFailure", () => {
	it("reports a removed implementer bundle entry using its relocated source", () => {
		const file = "plugin/pfdsl/agents/pfd-implementer.md";
		const result = runDistributionReviewCheck({
			readRecord: () => ({ commit: "a".repeat(40) }),
			commitExists: () => true,
			changedSince: () => [file],
		});
		assert.equal(result.ok, false);
		assert.deepEqual(result.files, [file]);
		const message = formatGateFailure(result);
		assert.ok(message.includes(file));
		assert.match(
			message,
			/fix in: scripts\/repo-agent-template\/pfd-implementer\.md/,
		);
	});

	it("points at the canonical source of every unreviewed file", () => {
		const message = formatGateFailure({
			base: "abc1234",
			files: ["plugin/pfdsl/skills/pfd-ops/SKILL.md"],
		});
		assert.match(
			message,
			/scripts\/harness-template\/skills\/pfd-ops\/SKILL\.md/,
		);
		assert.match(message, /abc1234/);
	});

	it("says the bundle was never reviewed, and how to clear the gate", () => {
		const message = formatGateFailure({
			base: EMPTY_TREE,
			files: ["plugin/pfdsl/commands/pfd-cycle.md"],
		});
		assert.match(message, /never been reviewed/);
		assert.match(message, /distribution-review/);
	});
});

describe("runDistributionReviewCheck", () => {
	const deps = ({ record, changed = [], reachable = true }) => ({
		readRecord: () => record,
		commitExists: () => reachable,
		changedSince: () => changed,
	});

	it("passes when nothing distributed has moved since the reviewed commit", () => {
		const result = runDistributionReviewCheck(
			deps({
				record: { commit: "a".repeat(40) },
				changed: ["packages/cli/src/cli.ts"],
			}),
		);
		assert.equal(result.ok, true);
	});

	it("fails, naming the files, when a distributed prompt has moved", () => {
		const result = runDistributionReviewCheck(
			deps({
				record: { commit: "a".repeat(40) },
				changed: ["plugin/pfdsl/skills/pfd-ops/SKILL.md"],
			}),
		);
		assert.equal(result.ok, false);
		assert.match(result.message, /pfd-ops\/SKILL\.md/);
	});

	it("fails when the record is absent, rather than treating absence as approval", () => {
		const result = runDistributionReviewCheck(
			deps({ record: null, changed: ["plugin/pfdsl/skills/pfd-ops/SKILL.md"] }),
		);
		assert.equal(result.ok, false);
		assert.match(result.message, /never been reviewed/);
	});

	it("asks for a fetch when the reviewed commit is not in this clone", () => {
		// A shallow clone or a squash-merged branch can leave the recorded
		// commit unreachable. Passing there would approve by accident.
		const result = runDistributionReviewCheck(
			deps({ record: { commit: "b".repeat(40) }, reachable: false }),
		);
		assert.equal(result.ok, false);
		assert.match(result.message, /git fetch/);
	});

	it("does not probe reachability of the empty tree", () => {
		let probed = false;
		const result = runDistributionReviewCheck({
			readRecord: () => ({ commit: null }),
			commitExists: () => {
				probed = true;
				return false;
			},
			changedSince: () => [],
		});
		assert.equal(probed, false);
		assert.equal(result.ok, true);
	});
});
