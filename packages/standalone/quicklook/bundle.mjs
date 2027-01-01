import { createRequire } from "node:module";
import { build } from "esbuild";

// Quick Look runs in a JSContext without the JIT entitlement, where JavaScriptCore before macOS 26
// rejects WebAssembly SIMD. "graphviz-wasm-no-simd" pins the last @hpcc-js/wasm built without it
// (2.31.0 enabled -msimd128). Before raising that pin, check that build.sh still passes: it runs
// the preview test with SIMD disabled.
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
				builder.onResolve({ filter: /^@hpcc-js\/wasm$/ }, ({ kind }) =>
					builder.resolve("graphviz-wasm-no-simd/graphviz", {
						resolveDir: import.meta.dirname,
						kind,
					}),
				);
			},
		},
	],
	outfile: "packages/standalone/quicklook/dist/preview.js",
});
