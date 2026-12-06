import ScreenSaver
import WebKit

/// The Human Blueprint as a macOS screensaver: the web app, bundled in Resources/web,
/// shown in a WKWebView in drift mode (`?saver`). Served over a private URL scheme so the
/// page's absolute paths and fetch() work exactly as on the web, with no network.
@objc(HumanBlueprintView)
final class HumanBlueprintView: ScreenSaverView {
    private var webView: WKWebView?
    private lazy var defaults = ScreenSaverDefaults(forModuleWithName: Bundle(for: Self.self).bundleIdentifier ?? "com.humanblueprint.screensaver")!

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        defaults.register(defaults: ["sound": false, "intro": true])
        wantsLayer = true
        layer?.backgroundColor = NSColor(red: 0.03, green: 0.027, blue: 0.04, alpha: 1).cgColor // the page's --bg, so loading never flashes white
        animationTimeInterval = 1 // the page animates itself

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleFiles(root: Bundle(for: Self.self).resourceURL!.appendingPathComponent("web")), forURLScheme: "blueprint")
        config.mediaTypesRequiringUserActionForPlayback = [] // the optional drone starts without a click
        let web = WKWebView(frame: bounds, configuration: config)
        web.autoresizingMask = [.width, .height]
        web.setValue(false, forKey: "drawsBackground")
        // The screensaver host's window can look hidden to WebKit, which then stops painting and timers
        // (seen in testing: frozen on the loading screen). Always render. Guarded: a no-op if the SPI goes away.
        if web.responds(to: Selector(("_setWindowOcclusionDetectionEnabled:"))) { web.setValue(false, forKey: "windowOcclusionDetectionEnabled") }
        addSubview(web)
        webView = web

        var query = ["saver"]
        if isPreview { query.append("preview") }
        if defaults.bool(forKey: "sound") && !isPreview { query.append("sound=1") }
        if !defaults.bool(forKey: "intro") || isPreview { query.append("skipintro") }
        web.load(URLRequest(url: URL(string: "blueprint://app/index.html?" + query.joined(separator: "&"))!))

        // Since macOS 14 the host process can outlive the screensaver and keep rendering; leave when it stops.
        DistributedNotificationCenter.default().addObserver(self, selector: #selector(willStop), name: .init("com.apple.screensaver.willstop"), object: nil)
    }

    required init?(coder: NSCoder) { fatalError("not used") }

    @objc private func willStop(_ note: Notification) {
        guard !isPreview else { return }
        webView?.removeFromSuperview()
        webView = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { exit(0) }
    }

    // MARK: Options sheet (System Settings → Screen Saver → Options)

    override var hasConfigureSheet: Bool { true }

    private var sheet: NSWindow?
    private let soundBox = NSButton(checkboxWithTitle: "Play the ambient sound", target: nil, action: nil)
    private let introBox = NSButton(checkboxWithTitle: "Open with the title line", target: nil, action: nil)

    override var configureSheet: NSWindow? {
        soundBox.state = defaults.bool(forKey: "sound") ? .on : .off
        introBox.state = defaults.bool(forKey: "intro") ? .on : .off
        if let sheet { return sheet }
        let done = NSButton(title: "Done", target: self, action: #selector(closeSheet))
        done.keyEquivalent = "\r"
        let stack = NSStackView(views: [soundBox, introBox, done])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 12
        stack.edgeInsets = NSEdgeInsets(top: 20, left: 20, bottom: 20, right: 20)
        let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 300, height: 130), styleMask: [.titled], backing: .buffered, defer: false)
        window.contentView = stack
        sheet = window
        return window
    }

    @objc private func closeSheet() {
        defaults.set(soundBox.state == .on, forKey: "sound")
        defaults.set(introBox.state == .on, forKey: "intro")
        defaults.synchronize()
        if let sheet { sheet.sheetParent?.endSheet(sheet) }
    }
}

/// Serves files from the bundled web build for blueprint://app/<path>.
private final class BundleFiles: NSObject, WKURLSchemeHandler {
    private let root: URL
    init(root: URL) { self.root = root.standardizedFileURL }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(path).standardizedFileURL
        let data = file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file) : nil
        let headers = ["Content-Type": Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream", "Content-Length": "\(data?.count ?? 0)"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data ?? Data())
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json",
                                "webp": "image/webp", "png": "image/png", "svg": "image/svg+xml", "woff2": "font/woff2", "txt": "text/plain"]
}
