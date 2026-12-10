// Explicit Chrome regression probe, separate from the Node unit suite.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const requireExtension = createRequire(
	new URL("../../vscode-extension/package.json", import.meta.url),
);
const { chromium } = requireExtension("playwright-core");
const server = await createServer({
	root: fileURLToPath(new URL("../", import.meta.url)),
	logLevel: "error",
	server: { host: "127.0.0.1", port: 0, strictPort: false },
	plugins: [
		{
			name: "normalized-workspace-fixture",
			transformIndexHtml: {
				order: "pre",
				handler: (html) =>
					html.replace("/src/main.ts", "/test/helpers/browser-entry.mjs"),
			},
		},
	],
});
const observations = [];
let browser;
try {
	await server.listen();
	browser = await chromium.launch({
		channel: "chrome",
		executablePath: process.env.PFDSL_PROBE_BROWSER,
		headless: true,
	});
	const page = await browser.newPage();
	await page.goto(server.resolvedUrls.local[0]);
	await page.getByRole("button", { name: "Try a sample" }).click();
	await page.locator("#inner svg").waitFor();
	const panel = page.getByRole("region", { name: "Normalized edges" });
	for (const width of [800, 900, 1280, 320]) {
		await page.setViewportSize({ width, height: 800 });
		for (const sidebar of [0, 227])
			for (const scale of [1, 2])
				for (const ratio of [0.1, 0.5, 0.9]) {
					await page.evaluate(
						({ sidebar, scale, ratio }) => {
							document.querySelector("#folder-sidebar").hidden = sidebar === 0;
							document.body.style.fontSize = `${13 * scale}px`;
							document
								.querySelector(".document")
								.style.setProperty("--source-ratio", ratio);
							document.querySelector(".workspace-divider").focus();
							window.usabilityWorkspace.active().normalize();
						},
						{ sidebar, scale, ratio },
					);
					const measured = await panel.evaluate((element) => {
						const bounds = element.getBoundingClientRect();
						const preview = document
							.querySelector(".preview-column")
							.getBoundingClientRect();
						const button = element.querySelector("button");
						const buttonBounds = button.getBoundingClientRect();
						const range = document.createRange();
						range.selectNodeContents(button);
						const lines = [...range.getClientRects()];
						return {
							panelWidth: bounds.width,
							expectedWidth: preview.width,
							leftOffset: bounds.left - preview.left,
							textFits:
								lines.length > 0 &&
								lines.every(
									(line) =>
										line.width > 0 &&
										line.left >=
											Math.max(buttonBounds.left, bounds.left) - 0.5 &&
										line.right <=
											Math.min(buttonBounds.right, bounds.right) + 0.5,
								),
						};
					});
					await panel.getByRole("button", { name: "Close" }).click();
					const clickRestores = await page.evaluate(
						() =>
							document.querySelector(".normalized-edges").hidden &&
							document.activeElement.matches(".workspace-divider"),
					);
					await page.evaluate(() =>
						window.usabilityWorkspace.active().normalize(),
					);
					await page.keyboard.press("Escape");
					const escapeRestores = await page.evaluate(
						() =>
							document.querySelector(".normalized-edges").hidden &&
							document.activeElement.matches(".workspace-divider"),
					);
					observations.push({
						width,
						sidebar,
						scale,
						ratio,
						...measured,
						clickRestores,
						escapeRestores,
					});
				}
	}
} finally {
	await browser?.close();
	await server.close();
}
if (process.argv[2])
	await writeFile(
		process.argv[2],
		`${JSON.stringify({ observations }, null, 2)}\n`,
	);
const failures = observations.filter(
	(r) =>
		r.width >= 800 &&
		(!r.textFits ||
			Math.abs(r.leftOffset) > 1 ||
			Math.abs(r.panelWidth - r.expectedWidth) > 1 ||
			!r.clickRestores ||
			!r.escapeRestores),
);
console.log(
	JSON.stringify({
		cases: observations.length,
		representativeFailures: failures,
	}),
);
assert.equal(
	failures.length,
	0,
	"The panel must fill the preview column and Close must remain readable and restore focus",
);
