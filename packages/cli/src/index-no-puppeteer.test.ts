import { expect, it, vi } from "vitest";
import { run } from "./index.js";

vi.mock("puppeteer", () => {
	throw new Error("Cannot find module 'puppeteer'");
});

it.each([
	"pdf",
	"png",
])("provides the install command when %s export is unavailable", async (format) => {
	const result = await run(["render", "-", "--format", format], {
		readStdin: () => "req >> design -> spec\n",
	});
	expect(result.exitCode).toBe(1);
	expect(result.binaryOutput).toBeUndefined();
	expect(result.stderr).toMatch(/\bnpm install puppeteer\b/);
});
