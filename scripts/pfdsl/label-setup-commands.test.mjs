// The adoption procedure in github-issues-backend.md tells an adopter to create
// the flow labels with gh. The audit compares each label's description with
// FLOW_LABELS exactly, so a command whose name or description drifts from
// FLOW_LABELS makes a freshly set-up repository fail its first audit. This
// test reads the commands out of the reference and holds them to FLOW_LABELS in
// both directions.
//
// It lives here, beside adopter-dependency-setup.test.mjs, and not under
// scripts/pfdsl/lib/: scripts/lib/install-templates.mjs distributes an explicit
// list, so no *.test.mjs under scripts/pfdsl/ ships to adopters, who do not
// have the reference's source path either.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { FLOW_LABELS } from "./lib/issues-flow-audit.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const REFERENCE = ".claude/skills/pfd-ops/references/github-issues-backend.md";

// The two command shapes the reference uses: `create` for a label that does
// not exist yet, and `edit` for one that does. `create --force` is not used:
// without --color it also replaces an existing label's colour with a random one.
// A description with a quote, `$`, backtick or backslash would not survive the
// double quotes, so such a description is reported as an unparseable command
// instead of being compared.
const COMMAND = /^gh label (create|edit) (\S+) --description "([^"$`\\]*)"$/;

function extractLabelCommands(markdown) {
	const lines = markdown
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => /^gh label (create|edit)\b/.test(line));
	return lines.map((line) => {
		const match = COMMAND.exec(line);
		assert.ok(
			match,
			`not in the form gh label create|edit <name> --description "<desc>": ${line}`,
		);
		return { verb: match[1], name: match[2], description: match[3] };
	});
}

function labelsFor(commands, verb) {
	return commands
		.filter((c) => c.verb === verb)
		.map(({ name, description }) => ({ name, description }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

const reference = readFileSync(join(root, REFERENCE), "utf8");

const expected = [...FLOW_LABELS].sort((a, b) => a.name.localeCompare(b.name));

for (const verb of ["create", "edit"]) {
	test(`the reference's label ${verb} commands carry exactly the labels the audit expects`, () => {
		const labels = labelsFor(extractLabelCommands(reference), verb);
		assert.equal(new Set(labels.map(({ name }) => name)).size, labels.length);
		assert.deepEqual(labels, expected);
	});
}
