import { readFileSync } from "node:fs";
import { type Frontmatter, resolveEffectiveFrontmatter } from "@pfdsl/core";
import {
	analyzeDependencySnapshot,
	analyzeSnapshot as analyzeSource,
	prepareDocument,
} from "@pfdsl/editor";
import type * as vscode from "vscode";

export const LANGUAGE_ID = "pfdsl";

interface CacheEntry {
	version: number;
	result: ReturnType<typeof analyzeSource>;
}

const cache = new Map<string, CacheEntry>();

export function analyzeDocument(
	doc: vscode.TextDocument,
): ReturnType<typeof analyzeSource> {
	const key = doc.uri.toString();
	const entry = cache.get(key);
	if (entry && entry.version === doc.version) return entry.result;
	const result = analyzeSource(doc.getText());
	cache.set(key, { version: doc.version, result });
	return result;
}

/** Dependency presets use saved files; the entry always uses its editor snapshot. */
function extendsLoader(path: string): ReturnType<typeof analyzeSource> | null {
	try {
		const src = readFileSync(path, "utf-8");
		return analyzeDependencySnapshot(path, src);
	} catch {
		return null;
	}
}

/**
 * Resolve `extends:`-inherited statusStyles/tag/group ([[SPEC_extends_inheritance]]) for a document
 * identified by `uri`, so preview/export match CLI `graph` rendering (#427).
 * Skipped for non-`file` schemes (e.g. untitled documents) — relative extends
 * paths need a real file location to resolve against.
 */
export function resolveEffectiveFrontmatterForUri(
	uri: { scheme: string; fsPath: string },
	frontmatter: Frontmatter | null,
): Frontmatter | null {
	if (uri.scheme !== "file") return frontmatter;
	return resolveEffectiveFrontmatter(uri.fsPath, frontmatter, extendsLoader);
}

export function dropAnalyzeCache(uri: vscode.Uri): void {
	cache.delete(uri.toString());
}

/** The registered VS Code preview consumes this host adapter's prepared snapshot. */
export function preparePreviewForDocument(doc: vscode.TextDocument) {
	return prepareDocument(
		analyzeDocument(doc),
		doc.uri.scheme === "file" ? doc.uri.fsPath : null,
		extendsLoader,
	);
}

/**
 * Problems entries: the document's own diagnostics plus unreadable-dependency V026 from the preview's closure (#1616).
 * A V026 raised in a dependency (a preset or subflow child) is prefixed with its declaring file, since the reference is not in this document.
 */
export function diagnosticsForDocument(doc: vscode.TextDocument) {
	const { diagnostics } = analyzeDocument(doc);
	if (doc.uri.scheme !== "file") return diagnostics;
	const unreadable = preparePreviewForDocument(doc)
		.presetDiagnostics.filter((d) => d.code === "V026")
		.map(({ file, ...d }) =>
			file === undefined
				? d
				: { ...d, message: `Dependency ${file}: ${d.message}` },
		);
	return [...diagnostics, ...unreadable];
}

export function clearAnalyzeCache(): void {
	cache.clear();
}
