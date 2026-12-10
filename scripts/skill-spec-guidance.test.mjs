import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { DIAGNOSTIC_REGISTRY } from "../packages/core/dist/index.js";

it("the shipped heading search finds the requested section for every diagnostic", () => {
	const bundle = "plugin/pfdsl/skills/pfdsl";
	const skill = readFileSync(`${bundle}/SKILL.md`, "utf8");
	const example =
		/§(\d+(?:\.\d+)*)[^\n]*?grep -nE '([^'\n]+)' <skill-directory>\/references\/spec\.md/.exec(
			skill,
		);
	assert.ok(example, "missing heading search in the shipped skill");
	const [, exampleSection, examplePattern] = example;
	const sections = new Set(
		Object.values(DIAGNOSTIC_REGISTRY).map((entry) => entry.section),
	);
	assert.ok(sections.size > 0);
	sections.add(exampleSection);
	for (const section of sections) {
		const pattern = examplePattern.replace(
			exampleSection.replaceAll(".", "\\."),
			section.replaceAll(".", "\\."),
		);
		const matches = execFileSync(
			"grep",
			["-nE", pattern, `${bundle}/references/spec.md`],
			{ encoding: "utf8" },
		);
		const numbers = matches
			.trimEnd()
			.split("\n")
			.map((line) => /^\d+:#+ (\d+(?:\.\d+)*)\.?\s/.exec(line)?.[1]);
		assert.deepEqual(
			numbers,
			[section],
			`search for section ${section}: ${matches}`,
		);
	}
});
