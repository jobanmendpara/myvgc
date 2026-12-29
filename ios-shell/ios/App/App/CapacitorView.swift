import SwiftUI
import Capacitor
import WebKit

struct CapacitorView: UIViewControllerRepresentable {
    // The page's own background colour, which follows the web app's theme and palette.
    @Binding var pageColor: UIColor

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        let controller = CAPBridgeViewController()
        controller.loadViewIfNeeded()
        let binding = $pageColor
        context.coordinator.observation = controller.webView?.observe(
            \.underPageBackgroundColor, options: [.initial, .new]
        ) { webView, _ in
            DispatchQueue.main.async { binding.wrappedValue = webView.underPageBackgroundColor }
        }
        return controller
    }

    func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}

    class Coordinator {
        var observation: NSKeyValueObservation?
    }
}
