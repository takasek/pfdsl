import assert from "node:assert/strict";
import test from "node:test";
import { createExportRun } from "../src/export-run.ts";

test("export captures unsaved source once, preserves partial results and releases the selected capability", async () => {
	const events = [],
		results = [];
	let source = "unsaved",
		available = true,
		finish;
	const run = createExportRun({
		snapshot: async () => {
			events.push(source);
			return { dot: source, tsv: "metadata", warnings: ["preset"] };
		},
		available: () => available,
		choose: async () =>
			new Promise((resolve) => {
				finish = resolve;
			}),
		convert: async (format, sources) => {
			if (format === "pdf") throw new Error("PDF failed");
			return new TextEncoder().encode(
				format === "tsv" ? sources.tsv : sources.dot,
			);
		},
		write: async (id, format, bytes) => {
			if (format === "png") throw new Error("disk full");
			events.push([id, format, new TextDecoder().decode(bytes)]);
			return `/chosen/a.${format}`;
		},
		release: async (id) => events.push(["release", id]),
		show: (value) => results.push(value),
	});
	const pending = run.run(["dot", "svg", "pdf", "png", "tsv"]);
	await new Promise((resolve) => setImmediate(resolve));
	source = "new editor text";
	finish({ id: 3 });
	await pending;
	assert.deepEqual(events, [
		"unsaved",
		[3, "dot", "unsaved"],
		[3, "svg", "unsaved"],
		[3, "tsv", "metadata"],
		["release", 3],
	]);
	assert.deepEqual(
		results.at(-1).map(({ format, status }) => [format, status]),
		[
			["dot", "saved"],
			["svg", "saved"],
			["pdf", "conversion-failed"],
			["png", "write-failed"],
			["tsv", "saved"],
		],
	);
	const late = run.run(["dot"]);
	await new Promise((resolve) => setImmediate(resolve));
	available = false;
	finish({ id: 4 });
	await late;
	assert.deepEqual(events.at(-1), ["release", 4]);
	assert.equal(results.length, 1);
});

test("switching tabs after saving begins retains all format results", async () => {
	let result,
		available = true;
	const started = Promise.withResolvers();
	const resume = Promise.withResolvers();
	const run = createExportRun({
		snapshot: async () => ({ dot: "source", tsv: "metadata", warnings: [] }),
		available: () => available,
		choose: async () => ({ id: 1 }),
		convert: async () => {
			started.resolve();
			await resume.promise;
			return new Uint8Array();
		},
		write: async (_id, format) => `/saved.${format}`,
		release: async () => {},
		show: (value) => {
			result = value;
		},
	});
	const pending = run.run(["dot", "svg"]);
	await started.promise;
	run.cancelPending();
	available = false;
	resume.resolve();
	await pending;
	assert.deepEqual(
		result.map(({ format, savedPath }) => [format, savedPath]),
		[
			["dot", "/saved.dot"],
			["svg", "/saved.svg"],
		],
	);
});
