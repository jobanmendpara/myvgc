import SwiftUI
import Capacitor
import WebKit

struct CapacitorView: UIViewControllerRepresentable {
    // The page's own background colour, which follows the web app's theme and palette.
    @Binding var pageColor: UIColor

    func makeUIViewController(context: Context) -> ShellViewController {
        let controller = ShellViewController()
        let binding = $pageColor
        controller.onPageColor = { color in
            DispatchQueue.main.async { binding.wrappedValue = color }
        }
        return controller
    }

    func updateUIViewController(_ vc: ShellViewController, context: Context) {}
}

/// The web view, set up for swiping back and for reporting its state to the tab bar.
final class WebViewController: CAPBridgeViewController {
    var onMessage: (([String: Any]) -> Void)?
    var onPageColor: ((UIColor) -> Void)?
    private var observation: NSKeyValueObservation?

    override func capacitorDidLoad() {
        guard let webView else { return }
        webView.allowsBackForwardNavigationGestures = true

        if let url = Bundle.main.url(forResource: "shell", withExtension: "js"),
           let source = try? String(contentsOf: url, encoding: .utf8) {
            let content = webView.configuration.userContentController
            content.add(MessageProxy { [weak self] in self?.onMessage?($0) }, name: "shell")
            content.addUserScript(
                WKUserScript(source: source, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }

        observation = webView.observe(\.underPageBackgroundColor, options: [.initial, .new]) {
            [weak self] webView, _ in
            self?.onPageColor?(webView.underPageBackgroundColor)
        }
    }
}

/// WebKit keeps a strong reference to its message handlers, so this stands between them.
private final class MessageProxy: NSObject, WKScriptMessageHandler {
    private let handle: ([String: Any]) -> Void

    init(_ handle: @escaping ([String: Any]) -> Void) { self.handle = handle }

    func userContentController(
        _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
    ) {
        if let body = message.body as? [String: Any] { handle(body) }
    }
}
