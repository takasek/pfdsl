import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPage = {
	setViewport: vi.fn(),
	setContent: vi.fn(),
	pdf: vi.fn(),
	screenshot: vi.fn(),
};
const mockBrowser = {
	newPage: vi.fn(),
	close: vi.fn(),
};

vi.mock("puppeteer", () => ({
	default: {
		launch: vi.fn().mockResolvedValue(mockBrowser),
	},
}));

import { run } from "./index.js";

const valid = { readStdin: () => "req >> design -> spec\n" };
const pdfBytes = Buffer.from("%PDF-1.4 fake");
const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff]);

beforeEach(() => {
	vi.clearAllMocks();
	mockPage.setViewport.mockReset().mockResolvedValue(undefined);
	mockPage.setContent.mockReset().mockResolvedValue(undefined);
	mockPage.pdf.mockReset().mockResolvedValue(pdfBytes);
	mockPage.screenshot.mockReset().mockResolvedValue(pngBytes);
	mockBrowser.newPage.mockReset().mockResolvedValue(mockPage);
	mockBrowser.close.mockReset().mockResolvedValue(undefined);
});

describe("binary diagram exports", () => {
	it.each([
		["pdf", "packing", pdfBytes],
		["png", "printing", pngBytes],
	] as const)("renders the requested diagram before returning %s bytes", async (format, node, bytes) => {
		const capture = format === "pdf" ? mockPage.pdf : mockPage.screenshot;
		let printedPage: string | undefined;
		capture.mockImplementationOnce(async () => {
			printedPage = mockPage.setContent.mock.lastCall?.[0];
			return bytes;
		});
		const result = await run(["render", "-", "--format", format], {
			readStdin: () => `order >> ${node} -> receipt\n`,
		});
		expect(result.exitCode).toBe(0);
		expect(result.binaryOutput).toEqual(bytes);
		expect(result.stdout).toBe("");
		expect(printedPage).toContain(`>${node}</text>`);
		expect(capture).toHaveBeenCalledOnce();
		expect(
			format === "pdf" ? mockPage.screenshot : mockPage.pdf,
		).not.toHaveBeenCalled();
		if (format === "png")
			expect(mockPage.screenshot).toHaveBeenCalledWith({ type: "png" });
		expect(mockBrowser.close).toHaveBeenCalledOnce();
	});

	it.each([
		"pdf",
		"png",
	] as const)("closes the browser after a %s render failure", async (format) => {
		const render = format === "pdf" ? mockPage.pdf : mockPage.screenshot;
		render.mockRejectedValueOnce(new Error("render exploded"));
		const r = await run(["render", "-", "--format", format], valid);
		expect(r.exitCode).toBe(1);
		expect(r.stderr).toContain("render exploded");
		expect(r.binaryOutput).toBeUndefined();
		expect(mockBrowser.close).toHaveBeenCalledOnce();
	});

	it("preserves the render failure when closing also fails, then recovers on the next call", async () => {
		mockPage.pdf.mockRejectedValueOnce(new Error("render exploded"));
		mockBrowser.close.mockRejectedValueOnce(new Error("close exploded"));
		const argv = ["render", "-", "--format", "pdf"];
		const failed = await run(argv, valid);
		expect(failed.exitCode).toBe(1);
		expect(failed.stderr).toContain("render exploded");
		expect(failed.stderr).not.toContain("close exploded");
		expect(mockBrowser.close).toHaveBeenCalledOnce();

		const recovered = await run(argv, valid);
		expect(recovered.exitCode).toBe(0);
		expect(recovered.binaryOutput).toEqual(pdfBytes);
		expect(mockBrowser.close).toHaveBeenCalledTimes(2);
	});
});
