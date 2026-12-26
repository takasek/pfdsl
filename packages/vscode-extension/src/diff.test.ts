import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DiffReport } from "@pfdsl/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as vscode from "vscode";

const host = vi.hoisted(() => {
	const commands = new Map<string, () => unknown>();
	const spawnSync = vi.fn();
	const window = {
		activeTextEditor: undefined as vscode.TextEditor | undefined,
		showQuickPick: vi.fn(),
		showInputBox: vi.fn(),
		showOpenDialog: vi.fn(),
		showInformationMessage: vi.fn(),
		showErrorMessage: vi.fn(),
	};
	return {
		commands,
		spawnSync,
		window,
		api: {
			window,
			commands: {
				registerCommand: (name: string, callback: () => unknown) => {
					commands.set(name, callback);
					return { dispose() {} };
				},
				executeCommand: vi.fn(async () => {}),
			},
			workspace: {
				getWorkspaceFolder: () => ({ uri: { fsPath: "/repo" } }),
			},
		},
	};
});

vi.mock("vscode", () => host.api);
vi.mock("node:child_process", () => ({ spawnSync: host.spawnSync }));

import { clearAnalyzeCache } from "./analyze.js";
import { registerDiff } from "./diff.js";

const baseSource = `---
artifact:
  spec:
    status: todo
    criteria: Reviewed
process:
  build:
    label: Build
---
req >> build -> spec
`;

beforeEach(() => {
	vi.clearAllMocks();
	clearAnalyzeCache();
	host.commands.clear();
	host.window.activeTextEditor = undefined;
});

describe("registered diff command", () => {
	it.each([
		"file",
		"git",
	])("reports edits from the chosen %s to the current document", async (mode) => {
		const directory = mkdtempSync(join(tmpdir(), "pfdsl-diff-command-"));
		try {
			const comparisonPath = join(directory, "comparison.pfdsl");
			const before = `${baseSource}legacy >> build\n`;
			host.window.showQuickPick.mockResolvedValue({ id: mode });
			if (mode === "file") {
				writeFileSync(comparisonPath, before);
				host.window.showOpenDialog.mockResolvedValue([
					{ fsPath: comparisonPath },
				]);
			} else {
				host.window.showInputBox.mockResolvedValue("HEAD~1");
				host.spawnSync.mockReturnValue({ status: 0, stdout: before });
			}
			const postDiff = vi.fn<[DiffReport | null], void>();
			registerDiff(
				{ subscriptions: [] } as unknown as vscode.ExtensionContext,
				postDiff,
			);

			const comparisons = [
				[
					before.replace("todo", "done").replace("Build", "Publish"),
					{ changedNodes: ["build", "spec"] },
				],
				[
					before.replace("legacy >> build", "fresh >> build"),
					{
						addedNodes: ["fresh"],
						removedNodes: ["legacy"],
						addedEdges: ["fresh -> build"],
						removedEdges: ["legacy -> build"],
					},
				],
				[before, {}],
			] as const;
			for (const [version, [text, changes]] of comparisons.entries()) {
				host.window.activeTextEditor = {
					document: {
						uri: {
							fsPath: "/repo/main.pfdsl",
							toString: () => "file:///repo/main.pfdsl",
						},
						languageId: "pfdsl",
						version: version + 1,
						getText: () => text,
					},
				} as vscode.TextEditor;
				await host.commands.get("pfdsl.diff")!();
				expect(postDiff).toHaveBeenCalledTimes(version + 1);
				expect(postDiff).toHaveBeenLastCalledWith({
					addedNodes: [],
					removedNodes: [],
					changedNodes: [],
					addedEdges: [],
					removedEdges: [],
					addedFeedback: [],
					removedFeedback: [],
					...changes,
				});
			}
			expect(host.api.commands.executeCommand).toHaveBeenCalledWith(
				"pfdsl.preview",
			);
			expect(host.window.showErrorMessage).not.toHaveBeenCalled();
			if (mode === "git") {
				expect(host.spawnSync).toHaveBeenCalledWith(
					"git",
					["show", "HEAD~1:main.pfdsl"],
					{ cwd: "/repo", encoding: "utf-8" },
				);
			} else {
				expect(host.spawnSync).not.toHaveBeenCalled();
			}
		} finally {
			rmSync(directory, { recursive: true, force: true });
		}
	});

	it("names the YAML error position of a git ref comparison target", async () => {
		host.window.showQuickPick.mockResolvedValue({ id: "git" });
		host.window.showInputBox.mockResolvedValue("HEAD~1");
		host.spawnSync.mockReturnValue({
			status: 0,
			stdout:
				"---\nartifact:\n  a:\n    label: A\n    description: x: y\n---\na >> p\n",
		});
		const postDiff = vi.fn<[DiffReport | null], void>();
		registerDiff(
			{ subscriptions: [] } as unknown as vscode.ExtensionContext,
			postDiff,
		);
		host.window.activeTextEditor = {
			document: {
				uri: {
					fsPath: "/repo/main.pfdsl",
					toString: () => "file:///repo/main.pfdsl",
				},
				languageId: "pfdsl",
				version: 1,
				getText: () => baseSource,
			},
		} as vscode.TextEditor;
		await host.commands.get("pfdsl.diff")!();
		expect(host.window.showErrorMessage).toHaveBeenCalledWith(
			expect.stringMatching(
				/comparison target at line 5, column 18\b.*Invalid YAML in front matter:\s+\S/,
			),
		);
		expect(postDiff).not.toHaveBeenCalled();
	});
});
