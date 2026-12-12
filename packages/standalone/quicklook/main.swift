import AppKit

let app = NSApplication.shared
app.setActivationPolicy(.regular)
DispatchQueue.main.async {
    let alert = NSAlert()
    alert.messageText = "PFDSL Quick Look"
    alert.informativeText = """
    Select a .pfdsl file in Finder and press the space bar to preview the diagram. Click to zoom in or fit the whole diagram.

    Keep this app in Applications. If you only see a file icon, enable PFDSL Quick Look in System Settings under Quick Look extensions.
    """
    alert.addButton(withTitle: "OK")
    app.activate(ignoringOtherApps: true)
    alert.runModal()
    app.terminate(nil)
}
app.run()
