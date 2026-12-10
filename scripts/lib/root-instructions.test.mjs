import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { findMissingHeadings } from "./companion-binding-check.mjs";
import { REQUIRED_BINDING_HEADINGS } from "./companion-binding-check-steps.mjs";
import {
	ROOT_INSTRUCTIONS_TEMPLATE_PATH,
	renderRootInstructions,
	renderRootInstructionsBody,
	renderTemplate,
} from "./root-instructions.mjs";

describe("renderRootInstructionsBody", () => {
	const template =
		"shared\n{{#claude}}\nclaude-only\n{{/claude}}\n{{#codex}}\ncodex-only\n{{/codex}}\n";
	for (const target of ["claude", "codex"]) {
		it(`renders shared content and the ${target} section`, () => {
			assert.equal(
				renderRootInstructionsBody({ template, target }),
				`shared\n${target}-only\n`,
			);
		});
	}

	it("rejects an unsupported target", () => {
		assert.throws(
			() => renderRootInstructionsBody({ template: "x", target: "other" }),
			/unsupported target other/,
		);
	});
});

describe("harness-foreign path literals", () => {
	// The substitution this replaced rewrote these literals downstream, which
	// silently corrupted prose that was *about* the two files rather than
	// pointing at one of them. Refusing is the replacement for rewriting: the
	// author is told to move the line into a harness section or to introduce a
	// per-harness value, rather than having the text changed under them.
	it("refuses a codex render whose shared prose names a Claude-only path", () => {
		assert.throws(
			() =>
				renderRootInstructionsBody({
					template: "shared: see CLAUDE.md for policy.\n",
					target: "codex",
				}),
			/root-instructions: codex output contains the Claude-only literal "CLAUDE\.md"/,
		);
	});

	it("refuses a claude render whose shared prose names a Codex-only path", () => {
		assert.throws(
			() =>
				renderRootInstructionsBody({
					template: "shared: hooks live in .codex/hooks.json.\n",
					target: "claude",
				}),
			/root-instructions: claude output contains the Codex-only literal "\.codex\/"/,
		);
	});

	it("allows a harness-only section to name its own harness's paths", () => {
		const template =
			"{{#claude}}see .claude/settings.json{{/claude}}{{#codex}}see .codex/hooks.json{{/codex}}";
		assert.equal(
			renderRootInstructionsBody({ template, target: "claude" }),
			"see .claude/settings.json",
		);
		assert.equal(
			renderRootInstructionsBody({ template, target: "codex" }),
			"see .codex/hooks.json",
		);
	});
});

describe("renderTemplate", () => {
	it("rejects a rendered document where an interpolated value reproduced literal template syntax", () => {
		// Mustache never leaves an unresolved *tag* in its own output (an unknown
		// variable interpolates to ""); the residue this guards against comes from
		// a raw (`{{{...}}}`) value whose own prose happens to contain `{{...}}` —
		// mustache does not recursively re-scan interpolated content.
		assert.throws(
			() =>
				renderTemplate({
					template: "{{#codex}}{{{note}}}{{/codex}}",
					view: { codex: true, note: "see the `{{example}}` syntax" },
				}),
			/unresolved template token \{\{example\}\}/,
		);
	});

	it("preserves Markdown in interpolated instructions", () => {
		const note = "Run `tool --format=<name>` & inspect the output.";
		assert.equal(
			renderTemplate({
				template: "{{#codex}}{{{note}}}{{/codex}}",
				view: { codex: true, note },
			}),
			note,
		);
	});
});

describe("renderRootInstructions", () => {
	it("adds a DO NOT EDIT notice naming the given authoritative source", () => {
		const output = renderRootInstructions({
			template: "# pfdsl\n\n{{#claude}}claude{{/claude}}",
			target: "claude",
			authoritativeSource: "scripts/root-instructions-template/INSTRUCTIONS.md",
		});
		assert.match(
			output,
			/^<!-- DO NOT EDIT\. Authoritative source: scripts\/root-instructions-template\/INSTRUCTIONS\.md\. -->$/m,
		);
	});

	it("includes the worktree instructions verbatim in the real Codex template only", () => {
		const template = readFileSync(ROOT_INSTRUCTIONS_TEMPLATE_PATH, "utf8");
		const instructions = renderRootInstructionsBody({
			template: "{{{codexWorktreeMetadataInstructions}}}",
			target: "codex",
		});
		assert.ok(instructions.trim().length > 0);
		const codex = renderRootInstructionsBody({ template, target: "codex" });
		const claude = renderRootInstructionsBody({ template, target: "claude" });
		assert.ok(codex.includes(instructions));
		assert.ok(!claude.includes(instructions));
	});

	// The repo work rules are reached through the root instructions, not the
	// distributed work-cycle slot (ADR-0048), so both targets must name the
	// binding section. The name they quote is read from the output and must be
	// a heading the companion check requires of that binding and that the
	// binding has, so a rename cannot pass by updating only some of the three.
	it("points both targets at the repo work rules section of the pfd-ops binding", () => {
		const template = readFileSync(ROOT_INSTRUCTIONS_TEMPLATE_PATH, "utf-8");
		const bindingPath = ".pfdsl/bindings/pfd-ops.md";
		const binding = readFileSync(
			new URL(`../../${bindingPath}`, import.meta.url),
			"utf-8",
		);
		const required = REQUIRED_BINDING_HEADINGS.find(
			(entry) => entry.path === bindingPath,
		);
		assert.ok(required, `${bindingPath} must have required headings`);
		for (const target of ["claude", "codex"]) {
			const output = renderRootInstructions({
				template,
				target,
				authoritativeSource:
					"scripts/root-instructions-template/INSTRUCTIONS.md",
			});
			const headings = output.split("\n").flatMap((line) => {
				const [, reference] = line.split(`\`${bindingPath}\``);
				return [...(reference ?? "").matchAll(/「([^」]+)」/g)].map(
					(match) => match[1],
				);
			});
			for (const heading of required.headings) {
				assert.ok(
					headings.includes(heading),
					`${target} must point at "${heading}"`,
				);
			}
			assert.deepEqual(findMissingHeadings(binding, headings), []);
		}
	});
});
