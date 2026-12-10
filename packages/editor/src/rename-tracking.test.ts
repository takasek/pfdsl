import { expect, it } from "vitest";
import { RenameTracking } from "./rename-tracking.js";

const request = {
	type: "renameNode" as const,
	requestId: "rename-1",
	nodeId: "p",
	newId: "build",
	label: "",
	source: "a >> p -> b\n",
};
const saved = "a >> build -> b\n";

it("keeps a rename when Undo removes only later comments", () => {
	const tracking = new RenameTracking();
	tracking.begin(request, saved);
	tracking.observe(saved);
	tracking.observe(`${saved}# first\n# second\n`);
	tracking.observe(`${saved}# first\n`, true);
	expect(tracking.invalidatedRequestId).toBeUndefined();
	tracking.observe(saved, true);
	tracking.observe(request.source, true);
	expect(tracking.invalidatedRequestId).toBe(request.requestId);
});

it("ignores Undo before the renamed text arrives and ordinary edits after it", () => {
	const tracking = new RenameTracking();
	tracking.begin(request, saved);
	tracking.observe(`${request.source}# draft\n`);
	tracking.observe(request.source, true);
	expect(tracking.invalidatedRequestId).toBeUndefined();

	tracking.observe(saved);
	tracking.observe("a >> building -> b\n");
	expect(tracking.invalidatedRequestId).toBeUndefined();
	tracking.observe(saved);
	tracking.observe(request.source, true);
	expect(tracking.invalidatedRequestId).toBe(request.requestId);
});

it.each([
	request.source,
	"build >> x -> y\n",
])("invalidates a rename when Undo removes its node or changes its kind: %s", (undone) => {
	const tracking = new RenameTracking();
	tracking.begin(request, saved);
	tracking.observe(saved);
	tracking.observe(undone, true);
	tracking.observe(saved);
	expect(tracking.invalidatedRequestId).toBe(request.requestId);
	tracking.begin({ ...request, requestId: "rename-2" }, saved);
	expect(tracking.invalidatedRequestId).toBeUndefined();
});

it("a label-only edit supersedes the previous ID move without tracking a new one", () => {
	const tracking = new RenameTracking();
	tracking.begin(request, saved);
	tracking.observe(saved);
	const labeled = `---\nprocess:\n  build: {label: Build}\n---\n${saved}`;
	tracking.begin(
		{
			...request,
			source: saved,
			requestId: "label-2",
			nodeId: "build",
			label: "Build",
		},
		labeled,
	);
	tracking.observe(labeled);
	tracking.observe(saved, true);
	tracking.observe(request.source, true);
	expect(tracking.invalidatedRequestId).toBeUndefined();
});
