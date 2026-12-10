import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "./run-exec.mjs";
import { shellParserPath } from "./shell-parser-tool.mjs";

const parser = shellParserPath(
	fileURLToPath(new URL("../../", import.meta.url)),
);

function literal(word) {
	const [part] = word.Parts;
	if (word.Parts.length !== 1) return undefined;
	if (part.Type === "Lit" || part.Type === "SglQuoted") return part.Value;
	if (
		part.Type === "DblQuoted" &&
		part.Parts?.length === 1 &&
		part.Parts[0].Type === "Lit"
	)
		return part.Parts[0].Value;
}

// Count direct runner commands, not quoted examples, conditional bodies or
// failures swallowed by another command. Preserve each Node process separately.
function directCommands(script) {
	if (!/\b(?:node|pnpm)\b/.test(script)) return [];
	const { Stmts = [] } = JSON.parse(
		run(parser, ["--to-json", "--language-dialect=bash"], { input: script }),
	);
	const commands = [];
	for (const { Cmd, Negated, Background } of Stmts) {
		if (Cmd?.Type !== "CallExpr" || Negated || Background) continue;
		const words = (Cmd.Args ?? []).map(literal);
		if (words[0] === "exit" || words[0] === "exec") break;
		commands.push(words);
	}
	return commands;
}

function nodeTestRuns(commands, directory = "") {
	return commands.flatMap(([program, flag, ...paths]) =>
		program === "node" &&
		flag === "--test" &&
		paths.length &&
		paths.every((path) => path && !path.startsWith("-"))
			? [paths.map((path) => posix.join(directory, path))]
			: [],
	);
}

export function entrypointTestRuns(scripts, workspacePackages) {
	return scripts
		.flatMap(directCommands)
		.flatMap((words) =>
			words.length === 3 &&
			words[0] === "pnpm" &&
			words[1] === "-r" &&
			words[2] === "test"
				? workspacePackages.flatMap(({ path, testScript }) =>
						nodeTestRuns(directCommands(testScript), path),
					)
				: nodeTestRuns([words]),
		);
}

export function requiredWorkflowCommands(steps) {
	return steps
		.filter(
			(step) =>
				(step.if === undefined ||
					step.if === true ||
					step.if === "success()") &&
				!step["continue-on-error"] &&
				step.run,
		)
		.map((step) => step.run);
}
