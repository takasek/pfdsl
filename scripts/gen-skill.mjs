#!/usr/bin/env node

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseSkillOutDir } from "./lib/skill-out-dir.mjs";

const outDir = parseSkillOutDir("scripts/gen-skill.mjs", process.argv.slice(2));
mkdirSync(outDir, { recursive: true });
for (const name of [
	"examples",
	"quality-guide",
	"review-perspectives",
	"samples",
	"spec",
]) {
	rmSync(join(outDir, "references", `${name}.md`), { force: true });
}
writeFileSync(
	join(outDir, "SKILL.md"),
	"---\nname: pfdsl\nsummary: Repository skill.\ndescription: Repository skill.\n---\n",
);
