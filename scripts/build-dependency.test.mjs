import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";

const root = new URL("../", import.meta.url);
const { scripts } = JSON.parse(
	readFileSync(new URL("package.json", root), "utf8"),
);

for (const target of ["test", "typecheck"]) {
	it(`make schedules the workspace build before ${target}`, () => {
		const recipe = execFileSync("make", ["-n", target], {
			cwd: root,
			encoding: "utf8",
		}).split("\n");
		const build = recipe.indexOf("pnpm -r build");
		assert.ok(
			build >= 0 && recipe.indexOf(`pnpm -r ${target}`) > build,
			recipe.join("\n"),
		);
	});

	it(`pnpm ${target} builds workspace packages before checking them`, (t) => {
		const cwd = mkdtempSync(join(tmpdir(), "pfdsl-build-order-"));
		t.after(() => rmSync(cwd, { recursive: true, force: true }));
		writeFileSync(
			join(cwd, "package.json"),
			JSON.stringify({ private: true, scripts }),
		);
		writeFileSync(join(cwd, "pnpm-workspace.yaml"), "packages: [member]\n");
		mkdirSync(join(cwd, "member"));
		writeFileSync(
			join(cwd, "member/package.json"),
			JSON.stringify({
				name: "member",
				scripts: {
					build: "echo build >> ../calls",
					[target]: `echo ${target} >> ../calls`,
				},
			}),
		);
		execFileSync("pnpm", ["run", target], { cwd, stdio: "pipe" });
		assert.deepEqual(
			readFileSync(join(cwd, "calls"), "utf8").trim().split("\n"),
			["build", target],
		);
	});
}
