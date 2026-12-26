#!/usr/bin/env node
// Adapter for the opt-in sweep workflow. Retention and verification belong
// to `pfdsl prune`; this script only resolves and invokes that CLI.
// Usage: node scripts/pfdsl/sweep-completed-chains.mjs <file> [--write]

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { requireGitHubIssues } from "./lib/github-issues-config.mjs";

const root = realpathSync(
	resolve(dirname(fileURLToPath(import.meta.url)), "../.."),
);
let file;
let write;
try {
	const { values, positionals } = parseArgs({
		options: { write: { type: "boolean" } },
		strict: true,
		allowPositionals: true,
	});
	if (positionals.length !== 1) {
		throw new TypeError(
			`expected exactly one positional argument (<file>), got ${positionals.length}`,
		);
	}
	[file] = positionals;
	write = values.write === true;
} catch (error) {
	console.error(`sweep-completed-chains: ${error.message}`);
	process.exit(2);
}

requireGitHubIssues(root, "sweep-completed-chains");

// Follow the supplied file, including symlinks, before checking ownership.
// A .git directory (repository) or .git file (worktree/submodule) starts
// a separate checkout even when its path is inside this deployment.
try {
	file = realpathSync(file);
	for (
		let directory = dirname(file);
		directory !== root;
		directory = dirname(directory)
	) {
		if (
			directory === dirname(directory) ||
			existsSync(resolve(directory, ".git"))
		) {
			throw new Error(`target is outside the deployed checkout: ${file}`);
		}
	}
} catch (error) {
	console.error(`sweep-completed-chains: ${error.message}`);
	process.exit(1);
}

// An explicit override must resolve on its own; never silently fall back.
// Use package JavaScript, not the pnpm .bin shell wrapper, with node.
// An adopter's own packages/cli is not ours: only trust it by package name.
function isOwnCliWorkspace() {
	try {
		const manifest = resolve(root, "packages/cli/package.json");
		return JSON.parse(readFileSync(manifest, "utf8")).name === "@pfdsl/cli";
	} catch {
		return false;
	}
}
const candidates = process.env.PFDSL_CLI
	? [process.env.PFDSL_CLI]
	: [
			...(isOwnCliWorkspace()
				? [resolve(root, "packages/cli/dist/cli.js")]
				: []),
			resolve(root, "node_modules/@pfdsl/cli/dist/cli.js"),
		];
const cli = candidates.find((path) => existsSync(path));
if (!cli) {
	console.error(
		"sweep-completed-chains: could not resolve the pfdsl CLI. Run 'pnpm -r build' in this repo, install @pfdsl/cli in an adopting repo, or set PFDSL_CLI to its JavaScript entry point.",
	);
	process.exit(1);
}

// The adapter's dry run requests a deletion report, while the CLI's default
// preview returns source. Forward both output streams and failures intact.
const result = spawnSync(
	process.execPath,
	[cli, "prune", file, "--json", ...(write ? ["--write"] : [])],
	{ stdio: "inherit" },
);
if (result.error)
	console.error(`sweep-completed-chains: ${result.error.message}`);
process.exit(result.status ?? 1);
