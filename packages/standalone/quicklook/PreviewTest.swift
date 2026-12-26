import AppKit
import JavaScriptCore

// Exercise the controller and bundled renderer without registering an extension.
@main
struct PreviewTest {
    @MainActor
    static func main() async throws {
        _ = NSApplication.shared
        let controller = PreviewViewController()
        let sample = URL(fileURLWithPath: "docs/samples/05-label-cjk.pfdsl")
        let rejected = JSContext()!.evaluateScript("Promise.reject(new TypeError('boom'))")!
        precondition(Preview.settled(rejected)["error"]?.contains("TypeError: boom") == true,
                     "A rejected render lost its reason")
        let first = try await Preview.load(sample)
        guard case .diagram(let svg, _) = first else {
            fatalError("Expected the Japanese sample to render, got \(first)")
        }
        precondition(svg.contains("紙のアンケート") && svg.contains("スキャン") && svg.contains("デジタルアンケート"))
        precondition(svg.contains("class=\"edge\""))
        try await controller.preparePreviewOfFile(at: sample)
        let scroll = controller.view.subviews.first as! NSScrollView
        let image = scroll.documentView as! NSImageView
        precondition(image.image!.size.width > 0 && image.image!.size.height > 0)
        let click = NSEvent.mouseEvent(with: .leftMouseDown, location: .zero, modifierFlags: [],
                                       timestamp: 0, windowNumber: 0, context: nil,
                                       eventNumber: 0, clickCount: 1, pressure: 1)!
        image.mouseDown(with: click)
        precondition(scroll.magnification > 1)
        image.mouseDown(with: click)
        precondition(scroll.magnification == 1)

        let preset = URL(fileURLWithPath: "docs/samples/13-preset.pfdsl")
        try await controller.preparePreviewOfFile(at: preset)
        let notice = controller.view.subviews.compactMap { $0 as? NSTextField }.first
        precondition(notice?.stringValue.contains("extends") == true)
        precondition(scroll.superview == nil)

        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".pfdsl")
        defer { try? FileManager.default.removeItem(at: file) }
        let text = "a >>\n</pre><img src=x onerror=alert(1)>"
        try text.write(to: file, atomically: true, encoding: .utf8)
        try await controller.preparePreviewOfFile(at: file)
        let fallback = controller.view.subviews.first as! NSScrollView
        let source = fallback.documentView as! NSTextView
        precondition(source.string.hasSuffix(text) && !source.isEditable)
        precondition(source.string != text)
        precondition(controller.view.subviews.count == 1)

        // A newer request can finish before the previous graph layout.
        try Data(repeating: 65, count: 2 * 1024 * 1024 + 1).write(to: file)
        let next = Task { @MainActor in try await controller.preparePreviewOfFile(at: file) }
        try await controller.preparePreviewOfFile(at: sample)
        try await next.value
        let latest = controller.view.subviews.first as! NSScrollView
        let warning = latest.documentView as! NSTextView
        precondition(warning.string.contains("2 MiB"))
        precondition(controller.view.subviews.count == 1, "A previous diagram appeared over the new preview")
        print("Quick Look preview passed")
    }
}
