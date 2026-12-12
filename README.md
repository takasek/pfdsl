# PFDSL — Process Flow DSL

A small DSL for describing process flows as artifacts and processes, and the input/output edges between them. Sources parse to a canonical edge list that can be re-emitted, validated, diffed, and rendered to Graphviz (DOT or SVG).

```pfdsl
[requirement, constraint] >> design -> spec
spec >>? design                       # feedback loop
[spec, codebase] >> implement -> code
code >> review -> review_report
```

![](docs/readme-example.svg)

## Spec

Language specification: [docs/spec/spec.md](docs/spec/spec.md)

Key syntax:
- `A >> P -> B` — A is input to process P, B is output of P
- `[a, b] >> P` — set notation (Cartesian product over edges)
- `R >>? P` — feedback edge (does not affect rank/topology)
- `A >> P -> B >> Q -> C` — chain (multi-segment statement)
- `# ...` — comment to end of line
- Trailing tokens (`<id>` or `]`) may be followed by a single newline (and optional comment lines) before a continuation operator (`>>`, `>>?`, `->`); blank lines force statement termination.

## Artifact status & tags (DOT styling)

Annotate artifacts with progress `status` (enum) and free-form `tags`, then map them to DOT node attributes via frontmatter.

```pfdsl
---
artifact:
  spec:
    status: done
    tags: [external, critical]
  impl:
    status: wip
statusStyles:
  done: { fillcolor: lightgray, style: filled }
  wip:  { fillcolor: lightyellow, style: filled }
tag:
  external: { label: External, style: { color: blue } }
  critical: { style: { penwidth: "3" } }
---
spec >> P -> impl
```

- `status` ∈ `done | wip | todo | waiting | suspended` (one per artifact, artifact-only)
- `tags` — arbitrary string array on **artifacts and processes**; undeclared tags are silently ignored
- `tag:` block declares per-tag `label` / `description` / `style` (parallel to `group:`)
- Allowed style attrs: `fillcolor | color | fontcolor | style | penwidth`
- Apply order: `tags` reverse-merge (first tag wins) → `statusStyles` overrides last (`status` artifact-only)

See the [status, tags and style rules](docs/spec/spec.md) ([[SPEC_status_tags_style_mapping]]) for details.

`[[SPEC_…]]` denotes a specification ID. Search for the ID in the linked file to find its definition.

## `index:` field (external tool numbering)

Artifacts and processes accept an optional `index:` integer. `pfdsl reindex` auto-assigns values in topological order; external tools (e.g. pfd-tools) read them as `D{index}` / `P{index}`. See the [metadata rules](docs/spec/spec.md) ([[SPEC_id_metadata]]) for constraints.

## Samples

Feature-by-feature syntax examples with rendered `.dot` and `.svg`: [docs/samples/](docs/samples/README.md).

## Features

- **Pipeline** — lexer → parser → normalizer → validator → canonical sorter → formatter (`@pfdsl/core`)
- **DOT / SVG** — Graphviz export and Wasm-based rendering (`@pfdsl/graphviz-exporter`, `@pfdsl/preview-engine`)
- **CLI** — `pfdsl check / fmt / render / diff` plus `graph` / `meta` / `status` command groups (`@pfdsl/cli`)
- **GitHub Actions** — [reusable SVG generation workflow](docs/reusable-pfdsl-svg.md) for sibling `.svg` files, with automatic or manual runs and direct push or PR output
- **VSCode extension** — syntax highlighting, diagnostics, hover, document formatter, live SVG preview (`@pfdsl/vscode-extension`)
- **[Quick Look for macOS](#quick-look-for-macos)** — select a `.pfdsl` file in Finder and press Space to preview the diagram
- **Claude Code skill** — syntax reference, CLI guidance, workflow for editing `.pfdsl` files (`.claude/skills/pfdsl/`); installable via `/plugin marketplace add takasek/pfdsl` + `/plugin install pfdsl@pfdsl`


## Quick start

Upgrading an existing installation? Read the [migration guide](docs/migration-guide.md) for version-specific cleanup and validation steps.

```bash
pnpm install
pnpm -r build
pnpm -r test
pnpm -r typecheck
```

## CLI

```bash
npm install -g @pfdsl/cli
pfdsl --help
pfdsl --version
```

For development (from this repo after `pnpm -r build`):

```bash
node packages/cli/dist/cli.js help
```

<!-- gen-readme-cli:start -->

```bash
pfdsl <command> [options]

Commands:
  check <file|-> [--reference-context <file>] [--strict] [--hints] [--json] [--no-color]
                           Validate a .pfdsl file (- = stdin)
  explain <code>           Print the summary and spec section for a diagnostic code (e.g. V021)
  fmt <file|-> [--write] [--check] [--no-color]
                           Format a .pfdsl file (- = stdin)
  delete <file|-> <id[,id...]> [--write] [--json] [--no-color]
                           Remove artifacts, processes, or groups from a .pfdsl file (- = stdin)
  prune <file|-> [--write] [--check] [--json] [--no-color]
                           Remove completed chains from a roadmap (- = stdin)
  rename <file|-> <old> <new> [--write] [--json] [--no-color]
                           Rename an artifact, process, or group id and every reference to it (- = stdin)
  render <file|-> [--reference-context <file>] [--format dot|svg|pdf|png] [--no-color]
                           Render as Graphviz DOT (default), SVG, PDF, or PNG (- = stdin)
                           PDF/PNG requires puppeteer in the CLI's own Node env (npm install puppeteer)
  diff <a> <b> [--format text|dot|svg] [--json] [--no-color]
                           Structural diff (text), or visual diff DOT/SVG

Command groups (run `pfdsl <group>` for their subcommands):
  graph summary|io|stats|neighbors|locate|describe|impact|depends-on|path|edges|orphans
                           Read-only queries on the graph topology
  meta create|get|list|values|set|sort|reindex|check-links
                           Read and write frontmatter metadata
  status ready|blocked|list|gaps
                           Planning queries derived from artifact status

  help                     Show this help

Exit codes:
  0  success (warnings are non-fatal)
  1  error (parse/validation error, or file cannot be read)
  2  invalid usage (missing argument, unknown flag or subcommand)
```

<!-- gen-readme-cli:end -->

## VSCode extension

See [packages/vscode-extension/README.md](packages/vscode-extension/README.md) for full feature docs.

```bash
make setup
make vscode-dev
```

Run these commands from the clone or worktree root with VS Code's `code` command available on your PATH.
`make vscode-dev` builds the extension and its dependencies, opens `packages/vscode-extension` as the VS Code workspace, and watches source changes.
Press `F5` in that window to launch an Extension Development Host with PFDSL loaded. In the host, `.pfdsl` files get:

- syntax highlighting (TextMate grammar; YAML embedded in frontmatter)
- inline diagnostics (parse / normalize / validate)
- hover metadata for artifacts and processes (label, owner, status, tags, parts)
- `Format Document` / `pfdsl.format`
- `PFDSL: Open Preview to the Side` (`pfdsl.preview`) — live SVG, refreshes on edit

## Quick Look for macOS

Build the optional Finder extension on macOS 13 or later with Xcode Command Line Tools, Node.js 24 and the repository's pinned pnpm version.
Run the following from the repository root.

```sh
make setup
make quicklook
```

Move `PFDSL Quick Look.app` from `packages/standalone/quicklook/dist/` to your Applications folder and open it once.
Keep the app there, even after closing the instructions.
If Finder only shows an icon, enable PFDSL Quick Look in the Quick Look extensions list in System Settings.
To uninstall, quit the app and move it to the Trash.

Select [a sample](docs/samples/05-label-cjk.pfdsl) in Finder and press Space.
Click the diagram to zoom in, scroll to explore it and click again to fit.
The extension renders the selected UTF-8 file locally (up to 2 MiB), without the CLI or a prebuilt SVG.
When the diagram references an external `extends` preset, a notice above the diagram explains that the preview skips the preset.
If the diagram cannot be parsed, Quick Look shows the diagnostic and source text.

## Standalone desktop app

Build for the current host with `make setup` followed by `make standalone`: a macOS `.app` or a Linux native executable.
Use `make standalone MODE=dev` on either OS to run the development app with hot reload.
See [desktop build prerequisites and commands](packages/standalone/README.md#building-and-development) for OS dependencies, output locations, Linux feature limits, and troubleshooting.
Windows builds are not supported by this application yet.

## Claude Code skill

A skill for Claude Code is bundled at `.claude/skills/pfdsl/`. It provides PFDSL syntax reference, CLI command guidance, and workflow steps for editing `.pfdsl` files. Claude Code picks it up automatically when working in this repo.

### Install via Claude Code plugin marketplace (recommended)

The `pfdsl`, `pfd-ecosystem`, `pfd-retro`, and `pfd-ops` skills, plus the `/pfd-cycle` and `/pfd-init` commands, are distributed as a Claude Code plugin (`plugin/pfdsl/`) through this repo's self-hosted marketplace:

```
/plugin marketplace add takasek/pfdsl
/plugin install pfdsl@pfdsl
```

Skills and commands are namespaced under the plugin: `pfdsl:pfdsl`, `pfdsl:pfd-ecosystem`, `pfdsl:pfd-retro`, `pfdsl:pfd-ops`, `/pfdsl:pfd-cycle`, `/pfdsl:pfd-init`. Updates ship by bumping the CLI version (`plugin.json`'s `version` field is derived from `packages/cli/package.json`); `/plugin marketplace update` picks up new releases.

The skills invoke the CLI as `pfdsl`, so adopters need `@pfdsl/cli` installed and on `PATH` (`npm install -g @pfdsl/cli`). Each skill's preflight verifies this and asks you to install or update when the binary is missing or older than the version the skill was generated against.

`pfd-ops` ships repo-side automation (GitHub Actions workflows, audit scripts) that the plugin mechanism can't write into your project directly, so adopting it is a separate step — see the section below.

### Regenerating the skill (contributors)

After changing `docs/spec/spec.md`, `docs/samples/`, or the skill template, regenerate the in-repo dev copy:

```bash
make gen-skill
```

The script copies `docs/spec/spec.md` and `docs/samples/` into `references/` alongside `SKILL.md`. `make gen-plugin` (which runs `gen-skill` itself) regenerates the marketplace plugin's copy too.

## pfd-cycle suite (cross-project)

A suite of Claude Code skills and commands for **PFD-driven project operations**: issue prioritization, progress tracking, artifact management, and session-learning routing across `roadmap` / `workflow` / `pipeline` PFDs.

Adopt it in any repo through the plugin:

```
/plugin marketplace add takasek/pfdsl
/plugin install pfdsl@pfdsl
/pfd-init
```

`/pfd-init` copies the `.pfdsl/` scaffold for the PFD kinds your project needs, and (optionally, step 3.5) deploys the GitHub-Issues backend automation — workflows and audit scripts — to the repo root, via the `check-install-sync.mjs` script bundled with the `pfd-ops` skill. Selecting GitHub Issues records `"githubIssues": {"enabled": true}` in `.pfdsl/config.json` before deployment. Other backends can omit the key. Rerunning the setup refreshes a repository that has enabled the GitHub Issues adapter. Files a later release dropped are removed and new ones copied without any extra flag; what the extra flags govern is whether a local edit standing in the way is discarded — `--overwrite-local-edits` for an edit on a path that survives, `--delete-edited-orphans` for one on a path that is going away. A rename on the canonical side is reported as a `Possible renames` pair so a local edit on the old path can be carried over to the new one first.

Once adopted, use `/pfd-cycle` to run a work cycle and `/pfd-retro` to audit and improve the process.

## Library

```sh
pnpm add @pfdsl/core
# SVG rendering (optional):
pnpm add @pfdsl/graphviz-exporter @pfdsl/preview-engine
```

```ts
import { format } from '@pfdsl/core';

const { output, diagnostics } = format(`
[a, b] >> proc -> result
result >>? proc
`);

console.log(output);
// a >> proc
// b >> proc
// result >>? proc
// proc -> result
```

One-shot pipeline (parse + normalize + validate + buildGraph) and SVG render:

```ts
import { analyze } from '@pfdsl/core';
import { renderGraph } from '@pfdsl/preview-engine';

const { graph, frontmatter, diagnostics } = analyze(source);
if (diagnostics.some(d => d.severity === 'error')) throw new Error('invalid source');
const svg = await renderGraph(graph, frontmatter, { format: 'svg' });
```

API reference: [packages/core/README.md](packages/core/README.md).

## Repo layout

```
packages/core/               @pfdsl/core              — DSL pipeline (parse / validate / format)
packages/graphviz-exporter/  @pfdsl/graphviz-exporter — Graph → DOT
packages/metadata-exporter/  @pfdsl/metadata-exporter — Graph → structured metadata (private, bundled into VSCode extension)
packages/preview-engine/     @pfdsl/preview-engine    — DOT → SVG (Graphviz wasm)
packages/cli/                @pfdsl/cli               — `pfdsl` CLI
packages/vscode-extension/   @pfdsl/vscode-extension  — VSCode language extension ([README](packages/vscode-extension/README.md))
docs/spec/                   Language specification (spec.md)
docs/samples/                Syntax samples — .pfdsl + .dot + .svg pairs
docs/                        ADRs, plans, roadmap
```
