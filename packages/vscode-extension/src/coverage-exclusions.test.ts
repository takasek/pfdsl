import { expect, it, vi } from "vitest";
import type { UserConfig } from "vitest/config";

it("keeps the coverage floor on production TypeScript except for the reviewed host adapters", async () => {
	const { default: config } = await vi.importActual<{ default: UserConfig }>(
		"../vitest.config.ts",
	);
	const coverage = config.test?.coverage;
	expect(coverage).toMatchObject({ include: ["src/**/*.ts"] });
	// Check the merged configuration so imports and spreads cannot hide an exclusion.
	expect(new Set(coverage?.exclude)).toEqual(
		new Set([
			"**/*.test.ts",
			"**/dist/**",
			"**/*.config.ts",
			"**/*.config.mjs",
			"**/codelens.ts",
			"**/connector.ts",
			"**/def-insertion.ts",
			"**/diagnostics.ts",
			"**/diff.ts",
			"**/document-link.ts",
			"**/export.ts",
			"**/extension.ts",
			"**/format.ts",
			"**/hover.ts",
			"**/jump.ts",
			"**/preview.ts",
			"**/sort-meta.ts",
			"**/utils.ts",
			"**/webview.ts",
		]),
	);
});
