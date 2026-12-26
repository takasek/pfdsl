import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	appendFileSync,
	cpSync,
	existsSync,
	lstatSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { copyTrackedFiles } from "./fixtures/copy-tracked-files.mjs";
import { CLAUDE_GENERATED_CAPABILITY_OUTPUTS } from "./harness-inventory.mjs";
import { decodeHarnessSources } from "./harness-source-decoder.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outputs = [
	...CLAUDE_GENERATED_CAPABILITY_OUTPUTS,
	"generated",
	"plugin",
	".agents",
	".codex",
	"CLAUDE.md",
	"AGENTS.md",
	".claude-plugin/marketplace.json",
];

function digest(root, paths) {
	const files = {};
	const visit = (relative) => {
		const path = join(root, relative);
		if (lstatSync(path).isDirectory())
			for (const name of readdirSync(path).sort()) visit(`${relative}/${name}`);
		else
			files[relative] = createHash("sha256")
				.update(readFileSync(path))
				.digest("hex");
	};
	for (const path of paths) visit(path);
	return files;
}

function fixture() {
	const root = mkdtempSync(join(tmpdir(), "pfdsl-harness-template-"));
	copyTrackedFiles(repo, root, [
		".claude",
		".github",
		"docs",
		"hooks",
		"scripts",
		"generated",
		"plugin",
		".agents",
		".codex",
		".claude-plugin",
		"AGENTS.md",
		"CLAUDE.md",
		"package.json",
		"packages",
		".gitignore",
	]);
	cpSync(
		join(repo, "scripts/harness-template"),
		join(root, "scripts/harness-template"),
		{ recursive: true },
	);
	cpSync(
		join(repo, "scripts/lib/harness-template.mjs"),
		join(root, "scripts/lib/harness-template.mjs"),
	);
	symlinkSync(join(repo, "node_modules"), join(root, "node_modules"));
	symlinkSync(
		join(repo, "packages/core/node_modules"),
		join(root, "packages/core/node_modules"),
	);
	for (const name of ["cli", "parser", "renderer", "exporter", "analyzer"]) {
		const source = join(repo, "packages", name, "dist");
		if (existsSync(source))
			symlinkSync(source, join(root, "packages", name, "dist"));
	}
	execFileSync("git", ["init", "--quiet"], { cwd: root });
	return root;
}

function generate(root, entry = "gen-plugin-dist-independent.mjs") {
	const result = spawnSync(process.execPath, [join(root, "scripts", entry)], {
		cwd: root,
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
}

it("rebuilds missing Claude outputs from canonical templates and stays byte-stable across both entrypoints", () => {
	const root = fixture();
	try {
		const maintained = digest(root, [
			".claude/settings.json",
			".claude/skills/distribution-review",
			".claude/agents/ci-triage.md",
		]);
		for (const path of [
			...CLAUDE_GENERATED_CAPABILITY_OUTPUTS,
			".claude/commands",
			".agents",
			".codex",
			"plugin",
		])
			rmSync(join(root, path), { recursive: true, force: true });
		const marketplacePath = join(root, ".claude-plugin/marketplace.json");
		const marketplace = JSON.parse(readFileSync(marketplacePath, "utf8"));
		marketplace.plugins[0].description = "stale fixture description";
		writeFileSync(marketplacePath, JSON.stringify(marketplace));
		appendFileSync(
			join(root, "docs/quality-guide.md"),
			"\nUpdated reference fixture.\n",
		);
		generate(root);

		const bundle = join(root, "plugin/pfdsl");
		for (const dir of ["skills", "commands"]) {
			const expected = readdirSync(join(root, "scripts/harness-template", dir));
			if (dir === "skills") expected.push("pfdsl");
			assert.deepEqual(
				readdirSync(join(bundle, dir)).sort(),
				expected.sort(),
				dir,
			);
		}
		const installedScript = "scripts/pfdsl/audit-issues-flow.mjs";
		assert.deepEqual(
			readFileSync(join(bundle, "skills/pfd-ops/install", installedScript)),
			readFileSync(join(root, installedScript)),
		);
		assert.match(
			readFileSync(
				join(bundle, "skills/pfdsl/references/quality-guide.md"),
				"utf8",
			),
			/Updated reference fixture\./,
		);
		const manifest = JSON.parse(
			readFileSync(join(bundle, ".claude-plugin/plugin.json"), "utf8"),
		);
		const cli = JSON.parse(
			readFileSync(join(root, "packages/cli/package.json"), "utf8"),
		);
		assert.equal(manifest.version, cli.version);
		assert.ok(
			manifest.description &&
				manifest.description !== marketplace.plugins[0].description,
		);
		marketplace.plugins[0].description = manifest.description;
		assert.deepEqual(
			JSON.parse(readFileSync(marketplacePath, "utf8")),
			marketplace,
		);
		const first = digest(root, outputs);
		execFileSync("git", ["add", "--", ...outputs], { cwd: root });
		generate(root);
		assert.deepEqual(digest(root, outputs), first);
		generate(root, "gen-plugin.mjs");
		assert.deepEqual(digest(root, outputs), first);
		for (const path of [
			...CLAUDE_GENERATED_CAPABILITY_OUTPUTS,
			"generated",
			"plugin",
			".agents",
			".codex",
			"CLAUDE.md",
			"AGENTS.md",
		])
			rmSync(join(root, path), { recursive: true, force: true });
		generate(root, "gen-plugin.mjs");
		assert.deepEqual(digest(root, outputs), first);
		assert.deepEqual(digest(root, Object.keys(maintained)), maintained);
		const claude = readFileSync(
			join(root, ".claude/skills/pfd-ops/SKILL.md"),
			"utf8",
		);
		const codex = readFileSync(
			join(root, ".agents/skills/pfd-ops/SKILL.md"),
			"utf8",
		);
		const frontmatter = (text) => parse(text.match(/^---\n([\s\S]*?)\n---/)[1]);
		assert.equal(
			frontmatter(codex).metadata.summary,
			frontmatter(claude).summary,
		);
		assert.equal(
			frontmatter(codex).description,
			frontmatter(claude).description,
		);
		assert.match(claude, /\.claude\/skills\/pfd-ops\/scripts/);
		assert.match(codex, /\.agents\/skills\/pfd-ops\/scripts/);
		assert.match(
			readFileSync(join(root, ".claude/commands/pfd-cycle.md"), "utf8"),
			/\$ARGUMENTS/,
		);
		assert.doesNotMatch(
			readFileSync(join(root, ".agents/skills/pfd-cycle/SKILL.md"), "utf8"),
			/\$ARGUMENTS/,
		);
		const implementer = readFileSync(
			join(root, ".codex/agents/pfd-implementer.toml"),
			"utf8",
		);
		assert.match(
			implementer,
			/Authoritative source: scripts\/repo-agent-template\/pfd-implementer\.md/,
		);
		assert.match(
			readFileSync(join(root, ".claude/agents/pfd-implementer.md"), "utf8"),
			/Authoritative source: scripts\/repo-agent-template\/pfd-implementer\.md/,
		);
		assert.deepEqual(readdirSync(join(root, "plugin/pfdsl/agents")), [
			"pfd-lens.md",
		]);
		assert.equal(existsSync(join(root, "plugin/pfdsl-codex/agents")), false);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

it("omits upstream checker annotations from harness Markdown in both plugin variants", () => {
	const root = fixture();
	try {
		const inputs = [
			"scripts/harness-template/skills/pfd-ops/SKILL.md",
			"scripts/harness-template/skills/pfd-ops/references/architecture.md",
			"scripts/harness-template/commands/pfd-cycle.md",
			"scripts/harness-template/agents/pfd-lens.md",
		];
		for (const input of inputs) {
			const path = join(root, input);
			writeFileSync(
				path,
				readFileSync(path, "utf8") +
					"\nLiteral §8<!-- spec-ref-literal: harness fixture -->。\n<!-- ordinary -->\n", // spec-ref-literal: annotation removal fixture
			);
		}
		const payload = "scripts/plugin-version-check.mjs";
		const payloadSource = join(
			root,
			"scripts/harness-template/skills/pfd-ops",
			payload,
		);
		const payloadComment =
			"// <!-- spec-ref-literal: JavaScript payload fixture -->\n";
		writeFileSync(
			payloadSource,
			readFileSync(payloadSource, "utf8") + payloadComment,
		);
		generate(root);
		for (const output of [
			"plugin/pfdsl/skills/pfd-ops/SKILL.md",
			"plugin/pfdsl/skills/pfd-ops/references/architecture.md",
			"plugin/pfdsl/commands/pfd-cycle.md",
			"plugin/pfdsl/agents/pfd-lens.md",
			"plugin/pfdsl-codex/skills/pfd-ops/SKILL.md",
			"plugin/pfdsl-codex/skills/pfd-ops/references/architecture.md",
			"plugin/pfdsl-codex/skills/pfd-cycle/SKILL.md",
			".codex/agents/pfd-lens.toml",
		]) {
			const text = readFileSync(join(root, output), "utf8");
			assert.doesNotMatch(text, /<!--\s*spec-ref-literal:/, output);
			assert.ok(text.includes("Literal §8。"), output); // spec-ref-literal: literal example must remain
			assert.ok(text.includes("<!-- ordinary -->"), output);
		}
		for (const input of inputs)
			assert.match(
				readFileSync(join(root, input), "utf8"),
				/<!-- spec-ref-literal:/,
			);
		for (const plugin of ["pfdsl", "pfdsl-codex"])
			assert.ok(
				readFileSync(
					join(root, `plugin/${plugin}/skills/pfd-ops/${payload}`),
					"utf8",
				).includes(payloadComment),
			);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

it("rejects canonical closure and omitted-branch tag errors, while leaving literal payload examples intact", () => {
	const root = fixture();
	try {
		const extraAgent = join(root, "scripts/repo-agent-template/undeclared.md");
		writeFileSync(extraAgent, "extra\n");
		assert.throws(
			() => decodeHarnessSources({ root }),
			/source-topology:.*undeclared/,
		);
		rmSync(extraAgent);
		const source = join(
			root,
			"scripts/harness-template/skills/pfd-grill/SKILL.md",
		);
		const baseline = readFileSync(source, "utf8");
		writeFileSync(source, `${baseline}\n{{#claude}}{{{unknown}}}{{/claude}}`);
		assert.throws(
			() => decodeHarnessSources({ root }),
			/harness-template:.*unknown/,
		);
		writeFileSync(
			source,
			`${baseline}\nQuoted CLAUDE.md and .claude/settings.json.\n`,
		);
		const literal = join(
			root,
			"scripts/harness-template/skills/pfd-knowledge-audit/references/knowledge-lifecycle.md",
		);
		writeFileSync(literal, "Literal {{example}} and CLAUDE.md.\n");
		generate(root);
		assert.match(
			readFileSync(join(root, ".agents/skills/pfd-grill/SKILL.md"), "utf8"),
			/Quoted CLAUDE.md and \.claude\/settings\.json/,
		);
		assert.match(
			readFileSync(
				join(
					root,
					".agents/skills/pfd-knowledge-audit/references/knowledge-lifecycle.md",
				),
				"utf8",
			),
			/Literal \{\{example\}\} and CLAUDE.md/,
		);
		writeFileSync(
			join(root, "scripts/harness-template/skills/pfd-grill/undeclared.md"),
			"extra\n",
		);
		assert.throws(
			() => decodeHarnessSources({ root }),
			/source-topology:.*undeclared/,
		);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

it("restores all generated Claude assets after a partial write failure and protects untracked Claude data", () => {
	const root = fixture();
	try {
		generate(root);
		execFileSync("git", ["add", "--", ...outputs], { cwd: root });
		const before = digest(root, outputs);
		const preload = join(root, "fault.cjs");
		writeFileSync(
			preload,
			`const fs = require('node:fs');
const write = fs.writeFileSync;
fs.writeFileSync = (path, ...args) => {
  if (String(path).endsWith('/.claude/commands/pfd-init.md')) throw new Error('injected Claude write failure');
  return write(path, ...args);
};
require('node:module').syncBuiltinESMExports();\n`,
		);
		const result = spawnSync(
			process.execPath,
			[
				"--require",
				preload,
				join(root, "scripts/gen-plugin-dist-independent.mjs"),
			],
			{ cwd: root, encoding: "utf8" },
		);
		assert.equal(result.status, 1, result.stderr);
		assert.match(result.stderr, /injected Claude write failure/);
		assert.deepEqual(digest(root, outputs), before);
		const stray = join(root, ".claude/skills/pfd-grill/local-note.md");
		writeFileSync(stray, "local untracked data\n");
		const lost = spawnSync(
			process.execPath,
			[join(root, "scripts/gen-plugin-dist-independent.mjs")],
			{ cwd: root, encoding: "utf8" },
		);
		assert.equal(lost.status, 1, lost.stderr);
		assert.match(lost.stderr, /delete untracked files/);
		assert.equal(readFileSync(stray, "utf8"), "local untracked data\n");
		rmSync(stray);
		assert.deepEqual(digest(root, outputs), before);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
