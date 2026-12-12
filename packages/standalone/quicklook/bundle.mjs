import { createRequire } from "node:module";
import { build } from "esbuild";

// The umbrella entry also pulls DuckDB and unrelated Wasm modules into a single-file bundle.
await build({
	entryPoints: ["packages/standalone/src/quicklook.ts"],
	bundle: true,
	globalName: "PFDSLQuickLook",
	minify: true,
	target: "safari16",
	alias: { path: createRequire(import.meta.url).resolve("path-browserify") },
	plugins: [
		{
			name: "graphviz-only",
			setup(builder) {
				builder.onResolve(
					{ filter: /^@hpcc-js\/wasm$/ },
					({ resolveDir, kind }) =>
						builder.resolve("@hpcc-js/wasm/graphviz", { resolveDir, kind }),
				);
			},
		},
	],
	outfile: "packages/standalone/quicklook/dist/preview.js",
});
