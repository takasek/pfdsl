import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { compareIds } from "./compare.js";

describe("compareIds", () => {
	it("orders mixed-case and accented IDs consistently and treats identical IDs as equal", () => {
		expect(["é", "B", "E", "b", "e", "要求"].sort(compareIds)).toEqual([
			"b",
			"B",
			"e",
			"E",
			"é",
			"要求",
		]);
		expect(compareIds("要求", "要求")).toBe(0);
		expect(compareIds("b", "a")).toBeGreaterThan(0);
	});

	it("keeps i before I when the host sorts I first", () => {
		// Node picks its default collation at startup. Use the same built API
		// that the CLI and exporters call, in a process with a Turkish locale.
		const output = execFileSync(
			process.execPath,
			[
				"--input-type=module",
				"--eval",
				`
			import { compareIds } from "@pfdsl/core";
			console.log(JSON.stringify({
				hostOrder: ["i", "I"].sort(new Intl.Collator().compare),
				pfdslOrder: ["I", "i"].sort(compareIds),
			}));
		`,
			],
			{
				cwd: new URL("..", import.meta.url),
				env: { ...process.env, LANG: "tr_TR.UTF-8", LC_ALL: "tr_TR.UTF-8" },
				encoding: "utf8",
			},
		);
		expect(JSON.parse(output)).toEqual({
			hostOrder: ["I", "i"],
			pfdslOrder: ["i", "I"],
		});
	});
});
