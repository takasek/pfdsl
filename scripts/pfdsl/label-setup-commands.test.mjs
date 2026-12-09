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
import { test } from "node:test";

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

test("the extractor rejects a command that is not in the documented shape", () => {
	assert.throws(
		() =>
			extractLabelCommands(
				'gh label create flow:managed --description "a \\"b\\"" --force',
			),
		/not in the form/,
	);
	assert.throws(
		() =>
			extractLabelCommands(
				'gh label create flow:managed --description "tracked in .pfdsl/roadmap.pfdsl" --force',
			),
		/not in the form/,
	);
});
