import assert from "node:assert/strict";
import test from "node:test";

/** Registers a scenario whose checks collect invariant violations. */
export function cell(label, run) {
	test(label, async () => {
		assert.deepEqual((await run()) ?? [], [], label);
	});
}
