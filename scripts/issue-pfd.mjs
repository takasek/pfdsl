#!/usr/bin/env node
/**
 * issue-pfd.mjs — keep one issue's PFD in GitHub issue artifacts (#1610).
 *
 * Repo-local and not distributed. The source artifact (generic) holds a marker
 * line and one ```pfdsl fence; the diagram artifact (embedded_html) holds the
 * rendered SVG and a stamp naming the source version it was drawn from.
 * A pulled file ends with an origin comment line that publish uses as the base
 * version. The update API has no conditional write, so publish checks the base
 * before writing and reads back afterwards: it reports a version it overwrote
 * in between rather than preventing it, and the artifact history keeps that
 * version.
 *
 * Usage: node scripts/issue-pfd.mjs --help
 */

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { isCliEntrypoint } from "./lib/cli-entrypoint.mjs";
import { resolveRepository } from "./pfdsl/lib/repository-identity.mjs";

export const SOURCE_MARKER = "<!-- pfdsl:issue-pfd source -->";
const SOURCE_NAME = "Issue PFD source";
const DIAGRAM_NAME = "Issue PFD diagram";
const CLI = fileURLToPath(
	new URL("../packages/cli/dist/cli.js", import.meta.url),
);
const MAX_BUFFER = 64 * 1024 * 1024;

export class IssuePfdError extends Error {
	constructor(message, exitCode = 1) {
		super(message);
		this.exitCode = exitCode;
	}
}

const lf = (text) => text.replace(/\r\n/g, "\n");
const withNewline = (text) => (text.endsWith("\n") ? text : `${text}\n`);

function fence(body) {
	const opens = [...body.matchAll(/^```pfdsl[ \t]*$/gm)];
	if (opens.length !== 1) return null;
	const start = opens[0].index + opens[0][0].length + 1;
	const close = /^```[ \t]*$/m.exec(body.slice(start));
	return close ? { start, end: start + close.index } : null;
}

/** The model inside the source's single pfdsl fence, or null when there is not exactly one. */
export function extractModel(body) {
	const text = lf(body);
	const at = fence(text);
	return at && text.slice(at.start, at.end);
}

/** Swap the fenced model and keep the marker and the prose around it. */
export function replaceModel(body, model) {
	const text = lf(body);
	const at = fence(text);
	return text.slice(0, at.start) + model + text.slice(at.end);
}

export const formatHeader = ({ owner, repo, issue, source, version }) =>
	`# issue-pfd: ${owner}/${repo}#${issue} source=${source} version=${version}`;

/** Split a pulled file into its model and the origin line that ends it. */
export function splitHeader(text) {
	const match =
		/(?:^|\n)# issue-pfd: ([\w.-]+)\/([\w.-]+)#(\d+) source=(\d+) version=(\d+)\n*$/.exec(
			lf(text),
		);
	if (!match) return null;
	const [line, owner, repo, issue, source, version] = match;
	return {
		origin: {
			owner,
			repo,
			issue: Number(issue),
			source: Number(source),
			version: Number(version),
		},
		model: lf(text).slice(0, match.index + (line.startsWith("\n") ? 1 : 0)),
	};
}

const escapeHtml = (text) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function diagramHtml({ source, version, result, svg, message }) {
	const content =
		result === "rendered"
			? `<p>Drawn from source artifact #${source}, version ${version}.</p>\n${svg}`
			: `<p>No diagram for source artifact #${source}, version ${version}: ${result === "invalid-source" ? "the source is invalid" : "rendering failed"}. Fix the source and run publish-diagram.</p>\n<pre>${escapeHtml(message)}</pre>`;
	return `<!doctype html>\n<html><head><meta charset="utf-8"><meta name="pfdsl-issue-pfd" content="source=${source} version=${version} result=${result}"><title>${DIAGRAM_NAME}</title></head>\n<body>\n${content}\n</body></html>\n`;
}

export function readStamp(html) {
	const match =
		/<meta name="pfdsl-issue-pfd" content="source=(\d+) version=(\d+) result=(rendered|failed|invalid-source)">/.exec(
			html,
		);
	return (
		match && {
			source: Number(match[1]),
			version: Number(match[2]),
			result: match[3],
		}
	);
}

function runGh(args, input) {
	return execFileSync("gh", args, {
		encoding: "utf8",
		input,
		maxBuffer: MAX_BUFFER,
		stdio: ["pipe", "pipe", "pipe"],
	});
}

function runCli(args, input) {
	if (!existsSync(CLI))
		throw new IssuePfdError(
			`pfdsl CLI is not built at ${CLI}; run make build`,
			2,
		);
	return spawnSync(process.execPath, [CLI, ...args], {
		input,
		encoding: "utf8",
		maxBuffer: MAX_BUFFER,
	});
}

/**
 * @param {{gh?: (args: string[], input?: string) => string, cli?: Function, repository?: {owner: string, repo: string}}} deps
 */
export function createIssuePfd({ gh = runGh, cli = runCli, repository } = {}) {
	const path = ({ owner, repo }, issue, number) =>
		`repos/${owner}/${repo}/issues/${issue}/artifacts${number ? `/${number}` : ""}`;
	const list = (r, issue) =>
		JSON.parse(gh(["api", "--paginate", "--slurp", path(r, issue)])).flat();
	function get(r, issue, number) {
		const record = JSON.parse(gh(["api", path(r, issue, number)]));
		const latest = record.versions.reduce((a, b) =>
			b.version > a.version ? b : a,
		);
		return {
			number,
			name: record.artifact.name,
			body: lf(record.artifact.body),
			version: latest.version,
			actor: latest.actor?.login,
			versions: record.versions,
		};
	}
	function write(r, issue, number, fields) {
		const method = number ? "PATCH" : "POST";
		const args = [
			"api",
			"--method",
			method,
			path(r, issue, number),
			"--input",
			"-",
		];
		const written =
			JSON.parse(gh(args, JSON.stringify(fields))).number ?? number;
		const after = get(r, issue, written);
		if (after.body !== fields.body)
			throw new IssuePfdError(
				`Write to artifact #${written} was not confirmed: its current body differs from what was sent. Check its history.`,
			);
		return after;
	}
	function find(r, issue) {
		const artifacts = list(r, issue);
		const sources = artifacts.filter(
			(a) => a.type === "generic" && lf(a.body).startsWith(SOURCE_MARKER),
		);
		if (sources.length > 1)
			throw new IssuePfdError(
				`Issue #${issue} has several PFD sources (artifacts ${sources.map((a) => `#${a.number}`).join(", ")}); keep one`,
			);
		const diagrams = artifacts.filter(
			(a) => a.type === "embedded_html" && readStamp(a.body),
		);
		// A source whose marker was deleted is still found through the one diagram
		// stamped with it, so draw can show it as invalid-source.
		const stamped =
			diagrams.length === 1 &&
			artifacts.find(
				(a) =>
					a.type === "generic" &&
					a.number === readStamp(diagrams[0].body).source,
			)?.number;
		const source = sources[0]?.number ?? (stamped || undefined);
		const diagram = diagrams.find((a) => readStamp(a.body).source === source);
		return { source, diagram };
	}
	function requireSource(r, issue) {
		const found = find(r, issue);
		if (found.source === undefined)
			throw new IssuePfdError(
				`Issue #${issue} has no PFD source; run create first`,
			);
		return found;
	}
	function check(model) {
		if (/^ {0,3}```/m.test(model))
			throw new IssuePfdError(
				"A model line starts with ``` (after up to three spaces) and would end the source fence; indent it four spaces or reword it",
			);
		const result = cli(["check", "-", "--no-color"], model);
		if (result.status !== 0)
			throw new IssuePfdError(
				`The model does not pass pfdsl check:\n${result.stdout}${result.stderr}`,
			);
	}
	function draw(r, issue) {
		const { source, diagram } = requireSource(r, issue);
		const current = get(r, issue, source);
		const model = extractModel(current.body);
		let outcome;
		const marked = current.body.startsWith(SOURCE_MARKER);
		const checked =
			!marked || model === null
				? null
				: cli(["check", "-", "--no-color"], model);
		if (checked === null || checked.status !== 0) {
			outcome = {
				result: "invalid-source",
				message: checked
					? `${checked.stdout}${checked.stderr}`
					: marked
						? "The source artifact does not have exactly one ```pfdsl fence."
						: `The source artifact does not start with the ${SOURCE_MARKER} marker line.`,
			};
		} else {
			const rendered = cli(
				["render", "-", "--format", "svg", "--no-color"],
				model,
			);
			outcome =
				rendered.status === 0
					? {
							result: "rendered",
							svg: rendered.stdout.slice(rendered.stdout.indexOf("<svg")),
						}
					: {
							result: "failed",
							message: `${rendered.stdout}${rendered.stderr}`,
						};
		}
		const body = diagramHtml({ source, version: current.version, ...outcome });
		let number = diagram?.number;
		if (!diagram)
			number = write(r, issue, undefined, {
				type: "embedded_html",
				name: DIAGRAM_NAME,
				body,
			}).number;
		else if (lf(diagram.body) !== body)
			write(r, issue, number, { name: diagram.name, body });
		if (outcome.result !== "rendered")
			throw new IssuePfdError(
				`Diagram artifact #${number} now shows ${outcome.result} for source version ${current.version}:\n${outcome.message}`,
			);
		return `diagram artifact #${number} shows source version ${current.version}`;
	}

	/** Mark file with origin unless it changed since it was read; otherwise say how to recover. */
	function mark(file, before, model, origin) {
		if (!readFileSync(file).equals(before))
			return `${file} changed while writing to GitHub and was left as is. Version ${origin.version} holds what was published; run node scripts/issue-pfd.mjs pull ${origin.issue} --out <new file> and reapply the later edits there.`;
		writeFileSync(file, `${model}${formatHeader(origin)}\n`);
		return "";
	}
	/** Finish create or publish, adding the note from mark to whatever it ends with. */
	function finish(kept, report) {
		let done;
		try {
			done = report();
		} catch (error) {
			if (kept && error instanceof IssuePfdError) error.message += `\n${kept}`;
			throw error;
		}
		if (kept) throw new IssuePfdError(`${done}\n${kept}`);
		return done;
	}

	return {
		async create(issue, file) {
			const before = readFileSync(file);
			const text = before.toString("utf8");
			if (splitHeader(text))
				throw new IssuePfdError(
					`${file} already belongs to an issue; use publish`,
				);
			const model = withNewline(lf(text));
			check(model);
			const existing = find(repository, issue).source;
			if (existing !== undefined)
				throw new IssuePfdError(
					`Issue #${issue} already has a PFD source (artifact #${existing}); pull it and publish instead`,
				);
			const created = write(repository, issue, undefined, {
				type: "generic",
				name: SOURCE_NAME,
				body: `${SOURCE_MARKER}\n\n\`\`\`pfdsl\n${model}\`\`\`\n`,
			});
			const origin = {
				...repository,
				issue,
				source: created.number,
				version: created.version,
			};
			const kept = mark(file, before, model, origin);
			return finish(
				kept,
				() =>
					`Created source artifact #${created.number} on #${issue}; ${draw(repository, issue)}`,
			);
		},
		async pull(issue, out) {
			const { source } = requireSource(repository, issue);
			const current = get(repository, issue, source);
			const model = extractModel(current.body);
			if (model === null)
				throw new IssuePfdError(
					`Source artifact #${source} version ${current.version} does not have exactly one \`\`\`pfdsl fence; fix it in the web editor`,
				);
			const origin = { ...repository, issue, source, version: current.version };
			try {
				writeFileSync(out, `${model}${formatHeader(origin)}\n`, { flag: "wx" });
			} catch (error) {
				if (error.code !== "EEXIST") throw error;
				throw new IssuePfdError(`${out} already exists; pull into a new file`);
			}
			return `Pulled source artifact #${source} version ${current.version} into ${out}`;
		},
		async publish(file) {
			const before = readFileSync(file);
			const parts = splitHeader(before.toString("utf8"));
			if (!parts)
				throw new IssuePfdError(
					`${file} has no "# issue-pfd:" origin line at its end; create or pull it first`,
				);
			const { origin, model } = parts;
			const r = { owner: origin.owner, repo: origin.repo };
			check(model);
			const current = get(r, origin.issue, origin.source);
			if (current.version !== origin.version)
				throw new IssuePfdError(
					`Source artifact #${origin.source} changed since pull: version ${current.version} by ${current.actor} is newer than ${origin.version}. Pull into a new file, reapply your edits and publish again.`,
				);
			const body = replaceModel(current.body, model);
			if (body === current.body)
				return `Source unchanged at version ${current.version}; ${draw(r, origin.issue)}`;
			gh(
				[
					"api",
					"--method",
					"PATCH",
					path(r, origin.issue, origin.source),
					"--input",
					"-",
				],
				JSON.stringify({ name: current.name, body }),
			);
			const after = get(r, origin.issue, origin.source);
			const later = after.versions
				.filter((v) => v.version > origin.version)
				.sort((a, b) => a.version - b.version);
			const mine = later.find((v) => lf(v.body) === body);
			if (!mine)
				throw new IssuePfdError(
					`Publish to artifact #${origin.source} was not confirmed: no version after ${origin.version} has this model. Check its history.`,
				);
			const describe = (versions) =>
				versions
					.map((v) => `version ${v.version} by ${v.actor?.login}`)
					.join(", ");
			const overwritten = later.filter((v) => v.version < mine.version);
			if (overwritten.length)
				throw new IssuePfdError(
					`Published version ${mine.version}, but it overwrote ${describe(overwritten)}, written after the check. That content stays in the artifact history; merge it, then pull and publish again.`,
				);
			const kept = mark(file, before, model, {
				...origin,
				version: mine.version,
			});
			const newer = later.filter((v) => v.version > mine.version);
			return finish(kept, () => {
				if (newer.length)
					throw new IssuePfdError(
						`Published version ${mine.version}, but ${describe(newer)} followed it. Pull again before the next edit.`,
					);
				return `Published source artifact #${origin.source} version ${mine.version}; ${draw(r, origin.issue)}`;
			});
		},
		async publishDiagram(issue) {
			return `Updated ${draw(repository, issue)}`;
		},
		async status(issue) {
			const { source, diagram } = requireSource(repository, issue);
			const current = get(repository, issue, source);
			if (!diagram)
				return {
					state: "missing",
					message: `missing: source artifact #${source} (version ${current.version}) has no diagram; run publish-diagram`,
				};
			const stamp = readStamp(diagram.body);
			if (stamp.version !== current.version)
				return {
					state: "stale",
					message: `stale: diagram artifact #${diagram.number} shows version ${stamp.version}; source artifact #${source} is at version ${current.version}. Run publish-diagram.`,
				};
			const state = stamp.result === "rendered" ? "current" : stamp.result;
			return {
				state,
				message: `${state}: diagram artifact #${diagram.number} matches source artifact #${source} version ${current.version}`,
			};
		},
	};
}

const USAGE = `Usage: node scripts/issue-pfd.mjs <command>

Keeps one issue's PFD in GitHub issue artifacts: a source artifact with one
\`\`\`pfdsl fence and a diagram artifact drawn from it.

Commands:
  create <issue> <file>      Post <file> as the issue's PFD source, draw its diagram
                             and append the origin line to <file> for publish
  pull <issue> --out <file>  Write the source's latest version to a new <file>
  publish <file>             Publish an edited pulled <file>, then redraw the diagram
  publish-diagram <issue>    Redraw the diagram from the source's latest version
  status <issue>             Compare the diagram with the source: current, stale,
                             failed, invalid-source or missing

The repository comes from GH_REPO or the git remote. Needs a gh whose api
command has --slurp, and a built CLI (make build). Exit codes: 0 done or
current, 1 refused or not current, 2 usage.`;

async function main(argv) {
	const { values, positionals } = parseArgs({
		args: argv,
		allowPositionals: true,
		strict: true,
		options: { out: { type: "string" }, help: { type: "boolean", short: "h" } },
	});
	const [command, target, file] = positionals;
	if (values.help || !command)
		return { code: values.help ? 0 : 2, text: USAGE };
	const arity = {
		create: 3,
		pull: 2,
		publish: 2,
		"publish-diagram": 2,
		status: 2,
	}[command];
	const issue = Number(target);
	if (
		arity !== positionals.length ||
		(command !== "publish" && !/^\d+$/.test(target)) ||
		(command === "pull") !== (values.out !== undefined)
	)
		return { code: 2, text: USAGE };
	const repository =
		command === "publish"
			? undefined
			: resolveRepository(process.cwd()).identity;
	const tool = createIssuePfd({ repository });
	if (command === "status") {
		const { state, message } = await tool.status(issue);
		return { code: state === "current" ? 0 : 1, text: message };
	}
	const text = await {
		create: () => tool.create(issue, file),
		pull: () => tool.pull(issue, values.out),
		publish: () => tool.publish(target),
		"publish-diagram": () => tool.publishDiagram(issue),
	}[command]();
	return { code: 0, text };
}

if (isCliEntrypoint(import.meta.url, process.argv[1])) {
	try {
		const { code, text } = await main(process.argv.slice(2));
		(code === 0 ? process.stdout : process.stderr).write(`${text}\n`);
		process.exitCode = code;
	} catch (error) {
		process.stderr.write(`${error.stderr || error.message}\n`);
		process.exitCode =
			error.exitCode ?? (error.code?.startsWith("ERR_PARSE_ARGS_") ? 2 : 1);
	}
}
