import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	globSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { computeExportSources } from "@pfdsl/editor";
import { renderDotToSvg } from "@pfdsl/preview-engine";
import { build } from "esbuild";
import { processSnapshot } from "../src/processing.ts";

test("WebKit retains dimensions and artwork in PDF and PNG exports and preserves PDF text", {
	skip: process.platform !== "darwin",
	timeout: 180000,
}, async (t) => {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const temporary = mkdtempSync(join(tmpdir(), "pfdsl-product-export-"));
	try {
		const cargo = process.env.CARGO ?? join(homedir(), ".cargo/bin/cargo");
		const manifest = join(root, "src-tauri/Cargo.toml");
		const metadata = spawnSync(
			cargo,
			[
				"+stable",
				"metadata",
				"--manifest-path",
				manifest,
				"--no-deps",
				"--format-version",
				"1",
			],
			{ encoding: "utf8" },
		);
		assert.equal(metadata.status, 0, metadata.stderr);
		const compiled = spawnSync(
			cargo,
			[
				"+stable",
				"build",
				"--manifest-path",
				manifest,
				"--locked",
				"--example",
				"native-pdf",
			],
			{ encoding: "utf8", timeout: 120000 },
		);
		assert.equal(compiled.status, 0, compiled.stderr);
		const pdfExport = join(
			JSON.parse(metadata.stdout).target_directory,
			"debug/examples/native-pdf",
		);
		const svg =
			'<svg xmlns="http://www.w3.org/2000/svg" width="640pt" height="480pt" viewBox="0 0 640.2 480.4"><text x="20" y="45" font-size="24" font-family="sans-serif">日本語の成果物 Export</text><rect x="10" y="60" width="600" height="400" fill="red" stroke="black"/></svg>';
		await build({
			entryPoints: [join(root, "src/export-image.ts")],
			bundle: true,
			format: "iife",
			globalName: "PFDExport",
			outfile: join(temporary, "png.js"),
		});
		const executable = join(temporary, "probe");
		const compile = spawnSync(
			"/usr/bin/clang",
			[
				"-fobjc-arc",
				"-mmacosx-version-min=11.0",
				"-framework",
				"AppKit",
				"-framework",
				"WebKit",
				"-framework",
				"PDFKit",
				join(root, "test/native-export-probe.m"),
				"-o",
				executable,
			],
			{ encoding: "utf8" },
		);
		assert.equal(compile.status, 0, compile.stderr);
		const pdf = join(temporary, "output.pdf"),
			png = join(temporary, "output.png");
		function probeExport(source, width, height) {
			const inputSvg = join(temporary, "input.svg");
			writeFileSync(inputSvg, source);
			const options = { encoding: "utf8", timeout: 40000 };
			const rendered = spawnSync(
				pdfExport,
				[inputSvg, String(width), String(height), pdf],
				options,
			);
			assert.equal(
				rendered.status,
				0,
				`${rendered.error ?? ""}\n${rendered.stderr}`,
			);
			const inspected = spawnSync(
				executable,
				[inputSvg, join(temporary, "png.js"), pdf, png],
				options,
			);
			assert.equal(
				inspected.status,
				0,
				`${inspected.error ?? ""}\n${inspected.stderr}\n${inspected.stdout}`,
			);
			return JSON.parse(inspected.stdout.trim().split("\n").at(-1));
		}
		const result = probeExport(svg, 640.2, 480.4);
		assert.equal(result.pdfPages, 1);
		assert.ok(Math.abs(result.pdfWidth - 481) <= 0.1, JSON.stringify(result));
		assert.ok(Math.abs(result.pdfHeight - 361) <= 0.1, JSON.stringify(result));
		// macOS 15 maps some ideographs to Kangxi radicals in the PDF text layer (#1634, a known limitation).
		assert.match(result.pdfText.normalize("NFKC"), /日本語の成果物/);
		assert.equal(result.pngWidth, 641);
		assert.equal(result.pngHeight, 481);
		assert.ok(result.whiteCorner);
		for (const [format, rgba] of [
			["PNG", result.centerRGBA],
			["PDF", result.pdfCenterRGBA],
		]) {
			const [red, green, blue, alpha] = rgba;
			assert.ok(
				red > 0.8 && green < red / 2 && blue < red / 2 && alpha > 0.98,
				`expected the opaque red rectangle at the center of the ${format}, got ${rgba}`,
			);
		}
		// Optional evidence destination is a local test output directory, never part of the product interface.
		if (process.env.PFDSL_EXPORT_TEST_EVIDENCE) {
			for (const name of ["output.pdf", "output.pdf.png", "output.png"])
				writeFileSync(
					join(process.env.PFDSL_EXPORT_TEST_EVIDENCE, name),
					readFileSync(join(temporary, name)),
				);
			writeFileSync(
				join(process.env.PFDSL_EXPORT_TEST_EVIDENCE, "result.json"),
				JSON.stringify(result, null, 2),
			);
		}
		const repository = fileURLToPath(new URL("../../../", import.meta.url));
		const samples = globSync("docs/samples/*.pfdsl", {
			cwd: repository,
		}).sort();
		assert.ok(samples.length > 0, "the export corpus includes shipped samples");
		const files = samples.concat([
			".pfdsl/roadmap.pfdsl",
			".pfdsl/workflow.pfdsl",
			".pfdsl/pipeline.pfdsl",
		]);
		for (const relative of files)
			await t.test(relative, async () => {
				const path = join(repository, relative);
				const prepared = await processSnapshot(
					readFileSync(path, "utf8"),
					path,
					async (file) => {
						try {
							return readFileSync(file, "utf8");
						} catch {
							return null;
						}
					},
				);
				assert.equal(prepared.message.type, "render", relative);
				const sources = computeExportSources(
					prepared.model.graph,
					prepared.frontmatter,
				);
				const graphSvg = await renderDotToSvg(sources.dot);
				const box = graphSvg
					.match(/viewBox="([^"]+)"/)[1]
					.split(/\s+/)
					.map(Number);
				const width = box[2],
					height = box[3];
				assert.match(sources.tsv, /^kind\tid\tlabel/);
				const result = probeExport(graphSvg, width, height);
				assert.equal(result.pdfPages, 1);
				assert.equal(result.pdfWidth, Math.ceil(width * 0.75));
				assert.equal(result.pdfHeight, Math.ceil(height * 0.75));
				const header = readFileSync(png);
				assert.equal(header.readUInt32BE(16), Math.ceil(width));
				assert.equal(header.readUInt32BE(20), Math.ceil(height));
				if (prepared.model.graph.nodes.size > 0)
					assert.ok(
						result.pdfText.trim().length > 0,
						`${relative}: PDF retains text`,
					);
			});
	} finally {
		rmSync(temporary, { recursive: true, force: true });
	}
});
