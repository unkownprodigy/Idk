import SwiftUI
import UIKit
import WebKit

/// Runs the bundled web game (the `www` folder in the app) and gives it what a web page can't have:
/// saves that iOS never clears, vibration, and a screen that stays on while riding.
final class Game: NSObject, ObservableObject, WKScriptMessageHandler, WKNavigationDelegate {
    private static let saveKey = "save"
    private let start = URL(string: "game://app/index.html")!
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    let view: WKWebView

    override init() {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(BundledFiles(), forURLScheme: "game")
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.preferences.isTextInteractionEnabled = false
        view = WKWebView(frame: .zero, configuration: setup)
        super.init()
        view.navigationDelegate = self
        view.backgroundColor = .clear
        view.scrollView.backgroundColor = .clear
        view.scrollView.isScrollEnabled = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.allowsLinkPreview = false
        setup.userContentController.add(self, name: "game")
        load()
    }

    private func load() {
        view.isOpaque = false // the launch picture shows through until the page is up
        let scripts = view.configuration.userContentController
        scripts.removeAllUserScripts()
        // Plays along with the player's own music, and the mute switch works.
        var code = "if (navigator.audioSession) navigator.audioSession.type = 'ambient';\n"
        if let save = UserDefaults.standard.string(forKey: Game.saveKey),
           let quoted = try? JSONEncoder().encode(save) {
            code += "window.savedGame = \(String(decoding: quoted, as: UTF8.self));\n"
        }
        #if DEBUG
        code += Game.debugCode
        #endif
        scripts.addUserScript(WKUserScript(source: code, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        view.load(URLRequest(url: start))
    }

    func halt() {
        view.evaluateJavaScript("window.game?.halt()") { _, _ in }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if let save = body["save"] as? String { UserDefaults.standard.set(save, forKey: Game.saveKey) }
        if let awake = body["awake"] as? Bool { // the menu is up, or a ride has started or stopped
            UIApplication.shared.isIdleTimerDisabled = awake
            view.isOpaque = true
        }
        if body["reload"] != nil { load() }
        if let pattern = body["buzz"] as? [NSNumber] { buzz(pattern.map(\.doubleValue)) }
        #if DEBUG
        if let line = body["log"] as? String { print("GAME", line); fflush(stdout) }
        if body["sideways"] != nil {
            view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: .landscapeRight)) { print("GAME ERROR", $0) }
        }
        #endif
    }

    /// The web's vibration pattern: milliseconds on, off, on and so on. Longer means a harder knock.
    private func buzz(_ pattern: [Double]) {
        var after = 0.0
        for (i, length) in pattern.prefix(9).enumerated() {
            if i % 2 == 0 {
                let tap = length < 15 ? light : length < 40 ? medium : heavy
                if after == 0 { tap.impactOccurred() } else {
                    DispatchQueue.main.asyncAfter(deadline: .now() + after / 1000) { tap.impactOccurred() }
                }
            }
            after += length
        }
    }

    // iOS can drop the page to free memory while the app is in the background.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, url.scheme == "https" else { return .allow }
        await UIApplication.shared.open(url)
        return .cancel
    }

    #if DEBUG
    /// For the automatic check in .github/workflows/ios.yml: prints page errors, and runs the script
    /// given in GAME_SCRIPT once the game is up.
    private static var debugCode: String {
        let script = ProcessInfo.processInfo.environment["GAME_SCRIPT"] ?? ""
        return """
        window.log = (...a) => webkit.messageHandlers.game.postMessage({ log: a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') });
        // The phone can take the graphics chip away at any moment. three.js then trips over it, which is no fault of the game.
        const fault = (...a) => { let gone = false; try { gone = document.getElementById('view').getContext('webgl2').isContextLost(); } catch {} log(gone ? 'DROPPED' : 'ERROR', ...a); };
        addEventListener('error', e => fault(e.message || (e.target && (e.target.src || e.target.href)) || 'unknown', e.filename || '', e.lineno || 0), true);
        addEventListener('unhandledrejection', e => fault(String(e.reason), String(e.reason && e.reason.stack || '').slice(0, 300).replace(/\\n/g, ' < ')));
        (function wait() {
          if (!window.game || document.getElementById('load')) return setTimeout(wait, 100);
          \(script)
        })();

        """
    }
    #endif
}

struct GameView: UIViewRepresentable {
    let game: Game
    func makeUIView(context: Context) -> WKWebView { game.view }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// Serves game://app/... from the `www` folder inside the app.
final class BundledFiles: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("www").standardizedFileURL
    private let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "txt": "text/plain; charset=utf-8", "mp3": "audio/mpeg",
        "jpg": "image/jpeg", "png": "image/png", "webp": "image/webp", "svg": "image/svg+xml", "woff2": "font/woff2", "glb": "model/gltf-binary"
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            return task.didFinish()
        }
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": types[file.pathExtension] ?? "application/octet-stream",
            "Content-Length": String(data.count),
            "Access-Control-Allow-Origin": "*"
        ])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {} // every answer is already complete
}
