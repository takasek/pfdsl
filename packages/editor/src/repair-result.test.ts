import { describe, expect, it } from "vitest";
import { repairResultMessage } from "./index.js";

describe("repair result notice", () => {
	it("identifies the removed normal input and the resulting warning", () => {
		const before = "a >> p -> b\na >>? p\n";
		const notice = repairResultMessage(
			{
				type: "deleteConnector",
				nodeId: "a",
				source: before,
				artifact: "a",
				process: "p",
				kind: "input",
			},
			before,
			"p -> b\na >>? p\n",
		);
		expect(notice).toContain("'a' >> 'p'");
		expect(notice.split("W008")[0]).toMatch(/normal input/i);
		expect(notice).toMatch(/W008\b.*'p'/);
	});

	it("identifies the authored feedback edge and omits pre-existing diagnostics", () => {
		const before =
			"'odd a' >> 'p-1' -> b\n'odd a' >>? 'p-1'\nq -> c\nd >>? q\n";
		const notice = repairResultMessage(
			{
				type: "deleteConnector",
				nodeId: "odd a",
				source: before,
				artifact: "odd a",
				process: "p-1",
				kind: "feedback",
			},
			before,
			"'odd a' >> 'p-1' -> b\nq -> c\nd >>? q\n",
		);
		expect(notice).toContain("'odd a' >>? 'p-1'");
		expect(notice).toMatch(/feedback/i);
		expect(notice).not.toMatch(/\b[WV]\d{3}\b/);
	});

	it("reports each new warning in order when an existing warning shares its code", () => {
		const source = "p -> b\na >>? p\n";
		const notice = repairResultMessage(
			{
				type: "deleteConnector",
				nodeId: "a",
				source,
				artifact: "a",
				process: "p",
				kind: "input",
			},
			source,
			`${source}q -> c\nd >>? q\nr -> e\nf >>? r\n`,
		);
		expect(notice.match(/\b[WV]\d{3}\b/g)).toEqual(["W008", "W008"]);
		const [, first, second] = notice.split("W008");
		expect(first).toContain("'q'");
		expect(second).toContain("'r'");
	});
});
