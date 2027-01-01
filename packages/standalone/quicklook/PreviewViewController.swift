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
        let preview = try await Preview.load(url)
        try Task.checkCancellation()
        guard requestID == request else { return }
        switch preview {
        case .text(let message):
            showText(message)
        case .diagram(let svg, let notice):
            guard let image = NSImage(data: Data(svg.utf8)) else {
                showText("Unable to display the diagram.")
                return
            }
            showDiagram(image, notice: notice)
        }
    }

    private func showDiagram(_ image: NSImage, notice: String) {
        var frame = view.bounds
        if !notice.isEmpty {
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
}

enum Preview {
    case diagram(svg: String, notice: String)
    case text(String)

    static func load(_ url: URL) async throws -> Preview {
        try await withCheckedThrowingContinuation { continuation in
            // JavaScriptCore delivers WebAssembly compilation callbacks on the creating thread's run loop.
            Thread.detachNewThread {
                continuation.resume(with: Result { try readAndRender(url) })
            }
        }
    }

    private static func readAndRender(_ url: URL) throws -> Preview {
        let file = try FileHandle(forReadingFrom: url)
        defer { try? file.close() }
        let limit = 2 * 1024 * 1024
        let data = try file.read(upToCount: limit + 1) ?? Data()
        guard data.count <= limit, let source = String(data: data, encoding: .utf8) else {
            return .text(data.count > limit ? "Preview limited to 2 MiB." : "Expected a UTF-8 file.")
        }
        guard let context = JSContext(),
              let script = Bundle.main.url(forResource: "preview", withExtension: "js") else {
            throw CocoaError(.fileNoSuchFile)
        }
        let renderer = try String(contentsOf: script, encoding: .utf8)
        context.evaluateScript("var performance = { now: Date.now };")
        context.evaluateScript(renderer, withSourceURL: script)
        guard context.exception == nil,
              let promise = context.objectForKeyedSubscript("PFDSLQuickLook")?
                .invokeMethod("preview", withArguments: [source]), context.exception == nil else {
            throw CocoaError(.executableLoad)
        }
        let result = withExtendedLifetime(context) { settled(promise) }
        guard let svg = result["svg"] else {
            return .text((result["error"] ?? "Unable to render this diagram.") + "\n\n" + source)
        }
        return .diagram(svg: svg, notice: result["notice"] ?? "")
    }

    static func settled(_ promise: JSValue) -> [String: String] {
        var result: [String: String]?
        let fulfilled: @convention(block) (JSValue) -> Void = { value in
            result = value.toDictionary() as? [String: String] ?? [:]
            CFRunLoopStop(CFRunLoopGetCurrent())
        }
        let rejected: @convention(block) (JSValue) -> Void = { reason in
            let message = reason.toString() ?? "unknown error"
            // The bundle is minified, so the stack goes to the log instead of the preview.
            if reason.isObject, let stack = reason.objectForKeyedSubscript("stack")?.toString() {
                NSLog("PFDSL Quick Look: %@\n%@", message, stack)
            }
            result = ["error": "Unable to render this diagram: \(message)"]
            CFRunLoopStop(CFRunLoopGetCurrent())
        }
        promise.invokeMethod("then", withArguments: [fulfilled, rejected])
        if result == nil {
            // Bound the wait for an unsettled promise on this private run loop.
            _ = CFRunLoopRunInMode(.defaultMode, 10, false)
        }
        return result ?? ["error": "Timed out rendering this diagram."]
    }
}
