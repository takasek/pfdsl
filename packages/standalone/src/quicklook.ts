import { renderDotToSvg } from "@pfdsl/preview-engine/renderer";
import { processSnapshot } from "./processing.js";

// Only the selected document is available in the Quick Look sandbox.
export async function preview(source: string) {
	const { model, message } = await processSnapshot(
		source,
		null,
		async () => null,
	);
	if (message.type === "error") return { error: message.message };
	if (message.type !== "render" || model.graph.nodes.size === 0)
		return { error: "No diagram to preview." };
	return {
		svg: await renderDotToSvg(message.dot),
		notice: model.frontmatter?.extends
			? "Showing this file only. External extends presets are omitted."
			: "",
	};
}
