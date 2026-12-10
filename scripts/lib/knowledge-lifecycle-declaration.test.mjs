import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { classifyDeclaration } from "../harness-template/skills/pfd-knowledge-audit/scripts/classify-knowledge-lifecycle.mjs";

const read = (path) => readFileSync(path, "utf8");

describe("knowledge audit configuration", () => {
	it("ships a scaffold that declines the audit without a migration warning", () => {
		const scaffold = "plugin/pfdsl/skills/pfd-ops/references/scaffold";
		const result = classifyDeclaration(
			read(`${scaffold}/config.json`),
			read(`${scaffold}/bindings/pfd-retro.md`),
		);
		assert.equal(result.state, "decline");
		assert.equal(result.reportRequired, false);
	});

	it("adopts the audit for the repository's configured targets without a migration warning", () => {
		const config = read(".pfdsl/config.json");
		const result = classifyDeclaration(
			config,
			read(".pfdsl/bindings/pfd-retro.md"),
		);
		assert.equal(result.state, "adopt");
		assert.ok(result.auditTargets.length > 0);
		assert.deepEqual(
			result.auditTargets,
			JSON.parse(config).knowledgeLifecycleAudit.targets,
		);
		assert.equal(result.reportRequired, false);
	});

	it("keeps the repository's completed-chain sweep enabled", () => {
		assert.equal(
			JSON.parse(read(".pfdsl/config.json")).sweepCompletedChains.enabled,
			true,
		);
	});
});
