import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	appendFileSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	createIssuePfd,
	diagramHtml,
	extractModel,
	formatHeader,
	IssuePfdError,
	readStamp,
	replaceModel,
	SOURCE_MARKER,
	splitHeader,
} from "./issue-pfd.mjs";

const REPO = { owner: "acme", repo: "plans" };
const MODEL = "request >> investigate -> findings\n";
const EDITED = `${MODEL}findings >> specify -> specification\n`;
const sourceBody = (model) =>
	`${SOURCE_MARKER}\n\nScope notes stay here.\n\n\`\`\`pfdsl\n${model}\`\`\`\n\nLinks stay too.\n`;

/** In-memory stand-in for the issue artifacts REST API as `gh api` returns it. */
function fakeGitHub() {
	const artifacts = new Map();
	let next = 1;
	const hooks = { beforePatch: undefined };
	const writes = [];
	const record = (a) => ({
		artifact: { number: a.number, type: a.type, name: a.name, body: a.body },
		versions: [...a.versions].reverse(),
		total_count: a.versions.length,
		has_next_page: false,
	});
	const edit = (number, body, actor = "someone-else") => {
		const a = artifacts.get(number);
		a.body = body;
		a.versions.push({
			version: a.versions.length + 1,
			body,
			actor: { login: actor },
		});
	};
	const add = (type, name, body) => {
		const a = { number: next++, type, name, body, versions: [] };
		artifacts.set(a.number, a);
		edit(a.number, body, "me");
		return a.number;
	};
	const gh = (args, input) => {
		const method = args.includes("--method")
			? args[args.indexOf("--method") + 1]
			: "GET";
		const path = args.find((arg) => arg.startsWith("repos/"));
		const match = path.match(
			/^repos\/acme\/plans\/issues\/(\d+)\/artifacts(?:\/(\d+))?$/,
		);
		assert.ok(match, `unexpected gh call: ${args.join(" ")}`);
		const number = match[2] && Number(match[2]);
		if (method === "GET" && !number)
			return JSON.stringify([
				[...artifacts.values()].map(({ versions, ...a }) => a),
			]);
		if (method === "GET") return JSON.stringify(record(artifacts.get(number)));
		const fields = JSON.parse(input);
		writes.push({ method, number, fields });
		if (method === "POST")
			return JSON.stringify({
				number: add(fields.type, fields.name, fields.body),
			});
		hooks.beforePatch?.(number);
		edit(number, fields.body, "me");
		return JSON.stringify({ number });
	};
	return { gh, artifacts, add, edit, hooks, writes };
}

let dir;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "issue-pfd-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function setup() {
	const github = fakeGitHub();
	const tool = createIssuePfd({ gh: github.gh, repository: REPO });
	return { github, tool };
}
async function created(model = MODEL) {
	const { github, tool } = setup();
	const file = join(dir, "plan.pfdsl");
	writeFileSync(file, model);
	await tool.create(7, file);
	return { github, tool, file };
}
const sourceOf = (github) =>
	[...github.artifacts.values()].find((a) => a.type === "generic");
const diagramOf = (github) =>
	[...github.artifacts.values()].find((a) => a.type === "embedded_html");

test("extractModel reads the single pfdsl fence and replaceModel keeps the prose", () => {
	assert.equal(extractModel(sourceBody(MODEL)), MODEL);
	assert.equal(replaceModel(sourceBody(MODEL), EDITED), sourceBody(EDITED));
	assert.equal(extractModel(sourceBody(MODEL).replaceAll("\n", "\r\n")), MODEL);
	assert.equal(extractModel(`${SOURCE_MARKER}\n\nno fence\n`), null);
	assert.equal(
		extractModel(`${sourceBody(MODEL)}\n\`\`\`pfdsl\nx\n\`\`\`\n`),
		null,
	);
});

test("the pulled file keeps its origin in a trailing comment line", () => {
	const origin = { ...REPO, issue: 7, source: 1, version: 3 };
	const text = `${MODEL}${formatHeader(origin)}\n`;
	assert.deepEqual(splitHeader(text), { origin, model: MODEL });
	assert.equal(splitHeader(MODEL), null);
});

test("the diagram stamp names the source version it was drawn from", () => {
	const html = diagramHtml({
		source: 1,
		version: 3,
		result: "rendered",
		svg: "<svg/>",
	});
	assert.deepEqual(readStamp(html), {
		source: 1,
		version: 3,
		result: "rendered",
	});
	const failed = diagramHtml({
		source: 1,
		version: 4,
		result: "invalid-source",
		message: "a < b",
	});
	assert.deepEqual(readStamp(failed), {
		source: 1,
		version: 4,
		result: "invalid-source",
	});
	assert.match(failed, /a &lt; b/);
	assert.equal(readStamp("<html></html>"), null);
});

test("create posts the source and a current diagram, then marks the file for publish", async () => {
	const { github, tool, file } = await created();
	const source = sourceOf(github);
	assert.equal(extractModel(source.body), MODEL);
	assert.ok(source.body.startsWith(SOURCE_MARKER));
	const diagram = diagramOf(github);
	assert.deepEqual(readStamp(diagram.body), {
		source: source.number,
		version: 1,
		result: "rendered",
	});
	assert.match(diagram.body, /<svg/);
	assert.equal(
		readFileSync(file, "utf8"),
		`${MODEL}${formatHeader({ ...REPO, issue: 7, source: source.number, version: 1 })}\n`,
	);
	assert.equal((await tool.status(7)).state, "current");
});

test("create refuses an issue that already has a source, and an invalid model", async () => {
	const { tool, github } = await created();
	const other = join(dir, "other.pfdsl");
	writeFileSync(other, MODEL);
	await assert.rejects(
		tool.create(7, other),
		/already has a PFD source \(artifact #1\)/,
	);
	writeFileSync(other, "a >> p ->\n");
	const fresh = setup();
	await assert.rejects(
		fresh.tool.create(8, other),
		(error) => error instanceof IssuePfdError && /P007/.test(error.message),
	);
	assert.equal(fresh.github.writes.length, 0);
	assert.equal(github.writes.length, 2);
});

test("pull writes the current model with its origin and never overwrites a file", async () => {
	const { github, tool } = await created();
	github.edit(1, sourceBody(EDITED));
	const out = join(dir, "pulled.pfdsl");
	await tool.pull(7, out);
	assert.deepEqual(splitHeader(readFileSync(out, "utf8")), {
		origin: { ...REPO, issue: 7, source: 1, version: 2 },
		model: EDITED,
	});
	await assert.rejects(tool.pull(7, out), /already exists/);
});

test("publish replaces the fence, reads it back, redraws the diagram and advances the file", async () => {
	const { github, tool } = await created();
	github.edit(1, sourceBody(MODEL));
	const out = join(dir, "pulled.pfdsl");
	await tool.pull(7, out);
	writeFileSync(out, readFileSync(out, "utf8").replace(MODEL, EDITED));
	await tool.publish(out);
	assert.equal(sourceOf(github).body, sourceBody(EDITED));
	assert.equal(readStamp(diagramOf(github).body).version, 3);
	assert.equal(splitHeader(readFileSync(out, "utf8")).origin.version, 3);
	assert.equal((await tool.status(7)).state, "current");
});

test("publish refuses when the source changed after the file was pulled", async () => {
	const { github, tool, file } = await created();
	github.edit(1, sourceBody(EDITED), "teammate");
	const writes = github.writes.length;
	writeFileSync(
		file,
		readFileSync(file, "utf8").replace(MODEL, `${MODEL}x >> y -> z\n`),
	);
	await assert.rejects(
		tool.publish(file),
		/changed since pull: version 2 by teammate/,
	);
	assert.equal(github.writes.length, writes);
	assert.equal(sourceOf(github).body, sourceBody(EDITED));
});

test("publish reports a version it overwrote between the check and the write", async () => {
	const { github, tool, file } = await created();
	github.hooks.beforePatch = (number) => {
		if (number === 1)
			github.edit(1, sourceBody("late >> edit -> lost\n"), "teammate");
		github.hooks.beforePatch = undefined;
	};
	writeFileSync(file, readFileSync(file, "utf8").replace(MODEL, EDITED));
	await assert.rejects(tool.publish(file), /overwrote version 2 by teammate/);
	assert.equal(
		github.artifacts.get(1).versions[1].body,
		sourceBody("late >> edit -> lost\n"),
	);
});

test("publish refuses an invalid model and a model that would break the fence", async () => {
	const { github, tool, file } = await created();
	const writes = github.writes.length;
	const original = readFileSync(file, "utf8");
	writeFileSync(file, original.replace(MODEL, "a >> p ->\n"));
	await assert.rejects(tool.publish(file), /P007/);
	writeFileSync(file, original.replace(MODEL, `${MODEL}# \`\`\`\n\`\`\`\n`));
	await assert.rejects(tool.publish(file), /fence/);
	writeFileSync(file, original.replace(MODEL, `${MODEL}   \`\`\`\n`));
	await assert.rejects(tool.publish(file), /four spaces/);
	writeFileSync(file, MODEL);
	await assert.rejects(tool.publish(file), /pull/);
	assert.equal(github.writes.length, writes);
});

test("publish without edits redraws only a diagram that is not current", async () => {
	const { github, tool, file } = await created();
	const writes = github.writes.length;
	await tool.publish(file);
	assert.equal(github.writes.length, writes);
	github.edit(
		2,
		diagramHtml({ source: 1, version: 0, result: "rendered", svg: "<svg/>" }),
	);
	await tool.publish(file);
	assert.equal(readStamp(diagramOf(github).body).version, 1);
	assert.equal(github.writes.length, writes + 1);
});

test("status tells stale, missing, failed and invalid-source apart", async () => {
	const { github, tool } = await created();
	github.edit(1, sourceBody(EDITED));
	assert.equal((await tool.status(7)).state, "stale");
	github.edit(
		1,
		`${SOURCE_MARKER}\n\nthe fence was deleted in the web editor\n`,
	);
	await assert.rejects(tool.publishDiagram(7), /invalid-source/);
	assert.equal((await tool.status(7)).state, "invalid-source");
	assert.doesNotMatch(diagramOf(github).body, /<svg/);
	github.edit(
		2,
		diagramHtml({ source: 1, version: 3, result: "failed", message: "x" }),
	);
	assert.equal((await tool.status(7)).state, "failed");
	github.artifacts.delete(2);
	assert.equal((await tool.status(7)).state, "missing");
	await assert.rejects(setup().tool.status(9), /no PFD source/);
});

/** gh that saves one more line to file while the first write to the API is in flight. */
function editingDuringWrite(gh, file, line) {
	let saved = false;
	return (args, input) => {
		const output = gh(args, input);
		if (!saved && args.includes("--method")) {
			saved = true;
			appendFileSync(file, line);
		}
		return output;
	};
}
const LATE = "late >> save -> kept\n";

test("create keeps a file saved while the source was being posted", async () => {
	const github = fakeGitHub();
	const file = join(dir, "plan.pfdsl");
	writeFileSync(file, MODEL);
	const tool = createIssuePfd({
		gh: editingDuringWrite(github.gh, file, LATE),
		repository: REPO,
	});
	await assert.rejects(
		tool.create(7, file),
		/Created source artifact #1 .*\n.*changed while writing to GitHub.*Version 1 .*node scripts\/issue-pfd\.mjs pull 7 --out/s,
	);
	assert.equal(readFileSync(file, "utf8"), `${MODEL}${LATE}`);
	assert.equal(extractModel(sourceOf(github).body), MODEL);
	assert.equal(readStamp(diagramOf(github).body).version, 1);
});

test("publish keeps a file saved while the source was being written", async () => {
	const { github, file } = await created();
	const edited = readFileSync(file, "utf8").replace(MODEL, EDITED);
	writeFileSync(file, edited);
	const tool = createIssuePfd({
		gh: editingDuringWrite(github.gh, file, LATE),
		repository: REPO,
	});
	await assert.rejects(
		tool.publish(file),
		/Published source artifact #1 version 2.*\n.*changed while writing to GitHub.*Version 2 .*node scripts\/issue-pfd\.mjs pull 7 --out/s,
	);
	assert.equal(readFileSync(file, "utf8"), `${edited}${LATE}`);
	assert.equal(extractModel(sourceOf(github).body), EDITED);
	assert.equal(readStamp(diagramOf(github).body).version, 2);
});

test("publish still says the file was left as is when the redraw fails", async () => {
	const { github, file } = await created();
	writeFileSync(file, readFileSync(file, "utf8").replace(MODEL, EDITED));
	github.edit(1, sourceBody(MODEL).replace(`${SOURCE_MARKER}\n`, ""));
	const tool = createIssuePfd({
		gh: editingDuringWrite(github.gh, file, LATE),
		repository: REPO,
	});
	const edited = readFileSync(file, "utf8").replace(/version=1/, "version=2");
	writeFileSync(file, edited);
	await assert.rejects(
		tool.publish(file),
		/invalid-source.*\n.*changed while writing to GitHub.*Version 3 /s,
	);
	assert.equal(readFileSync(file, "utf8"), `${edited}${LATE}`);
});

test("a source whose marker was deleted in the web editor is drawn as invalid-source", async () => {
	const { github, tool } = await created();
	github.edit(1, sourceBody(EDITED).replace(`${SOURCE_MARKER}\n`, ""));
	assert.equal((await tool.status(7)).state, "stale");
	await assert.rejects(tool.publishDiagram(7), /invalid-source.*marker/s);
	assert.deepEqual(readStamp(diagramOf(github).body), {
		source: 1,
		version: 2,
		result: "invalid-source",
	});
	assert.equal((await tool.status(7)).state, "invalid-source");
	github.add(
		"embedded_html",
		"copy",
		diagramHtml({ source: 1, version: 2, result: "rendered", svg: "<svg/>" }),
	);
	await assert.rejects(tool.publishDiagram(7), /no PFD source/);
});

test("a malformed option is a usage error", () => {
	const script = fileURLToPath(new URL("./issue-pfd.mjs", import.meta.url));
	for (const args of [
		["pull", "1", "--out"],
		["status", "1", "--nope"],
	]) {
		const run = spawnSync(process.execPath, [script, ...args], {
			encoding: "utf8",
		});
		assert.equal(run.status, 2, args.join(" "));
	}
});
