import { cpSync, lstatSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { gitLsFiles } from "../run-exec.mjs";

export function copyTrackedFiles(checkout, fixture, pathspecs) {
	for (const path of gitLsFiles(["--", ...pathspecs], { cwd: checkout })) {
		const source = join(checkout, path);
		// An unstaged deletion is still in the index. Keep dangling symlinks.
		if (!lstatSync(source, { throwIfNoEntry: false })) continue;
		const destination = join(fixture, path);
		mkdirSync(dirname(destination), { recursive: true });
		cpSync(source, destination, { recursive: true, verbatimSymlinks: true });
	}
}
