import AppKit
import JavaScriptCore
import QuickLookUI

private final class DiagramView: NSImageView {
    override func mouseDown(with event: NSEvent) {
        guard let scroll = enclosingScrollView, let size = image?.size else { return }
        let scale = max(2, size.width / bounds.width, size.height / bounds.height)
        scroll.setMagnification(scroll.magnification > 1 ? 1 : scale,
                                centeredAt: convert(event.locationInWindow, from: nil))
    }
}

final class PreviewViewController: NSViewController, QLPreviewingController {
    private var requestID = UUID()

    override func loadView() {
        preferredContentSize = NSSize(width: 960, height: 640)
        view = NSView(frame: NSRect(origin: .zero, size: preferredContentSize))
    }

    func preparePreviewOfFile(at url: URL) async throws {
        let request = UUID()
        requestID = request
        view.subviews = []
        let file = try FileHandle(forReadingFrom: url)
        defer { try? file.close() }
        let limit = 2 * 1024 * 1024
        let data = try file.read(upToCount: limit + 1) ?? Data()
        guard data.count <= limit, let source = String(data: data, encoding: .utf8) else {
            showText(data.count > limit ? "Preview limited to 2 MiB." : "Expected a UTF-8 file.")
            return
        }
        let result = try await render(source)
        try Task.checkCancellation()
        guard requestID == request else { return }
        guard let svg = result["svg"], let image = NSImage(data: Data(svg.utf8)) else {
            showText((result["error"] ?? "Unable to render this diagram.") + "\n\n" + source)
            return
        }

        var frame = view.bounds
        if let notice = result["notice"], !notice.isEmpty {
            let label = NSTextField(labelWithString: notice)
            label.frame = NSRect(x: 12, y: frame.height - 26, width: frame.width - 24, height: 20)
            label.autoresizingMask = [.width, .minYMargin]
            view.addSubview(label)
            frame.size.height -= 32
        }
        let scroll = NSScrollView(frame: frame)
        scroll.autoresizingMask = [.width, .height]
        scroll.backgroundColor = .white
        scroll.hasVerticalScroller = true
        scroll.hasHorizontalScroller = true
        scroll.allowsMagnification = true
        scroll.minMagnification = 1
        scroll.maxMagnification = 64
        let diagram = DiagramView(frame: NSRect(origin: .zero, size: scroll.contentSize))
        diagram.autoresizingMask = [.width, .height]
        diagram.image = image
        diagram.imageScaling = .scaleProportionallyUpOrDown
        scroll.documentView = diagram
        view.addSubview(scroll)
    }

    private func showText(_ text: String) {
        let scroll = NSTextView.scrollableTextView()
        scroll.frame = view.bounds
        scroll.autoresizingMask = [.width, .height]
        let content = scroll.documentView as! NSTextView
        content.isEditable = false
        content.textContainerInset = NSSize(width: 12, height: 12)
        content.font = .monospacedSystemFont(ofSize: 13, weight: .regular)
        content.string = text
        view.addSubview(scroll)
    }

    func render(_ source: String) async throws -> [String: String] {
        guard let context = JSContext(),
              let script = Bundle.main.url(forResource: "preview", withExtension: "js") else {
            throw CocoaError(.fileNoSuchFile)
        }
        let renderer = try String(contentsOf: script, encoding: .utf8)
        context.evaluateScript("var performance = { now: Date.now };")
        context.evaluateScript(renderer)
        guard context.exception == nil,
              let promise = context.objectForKeyedSubscript("PFDSLQuickLook")?
                .invokeMethod("preview", withArguments: [source]), context.exception == nil else {
            throw CocoaError(.executableLoad)
        }
        // The WebAssembly loader resolves its promise asynchronously on this run loop.
        defer { withExtendedLifetime(context) {} }
        return await withCheckedContinuation { continuation in
            let success: @convention(block) (JSValue) -> Void = { value in
                continuation.resume(returning: value.toDictionary() as? [String: String] ?? [:])
            }
            let failure: @convention(block) (JSValue) -> Void = { _ in
                continuation.resume(returning: [:])
            }
            promise.invokeMethod("then", withArguments: [success, failure])
        }
    }
}
