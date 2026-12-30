import UIKit

/// The web view with a native tab bar over it. The bar is a `UITabBar`, which iOS 26 draws in
/// Liquid Glass. Tapping a tab clicks the web app's own link, so the web app still does the
/// navigating (see shell.js).
final class ShellViewController: UIViewController, UITabBarDelegate {
    private struct Tab {
        let title: String
        let symbol: String
        /// The web app's path for this area, or nil for "More", which opens the web app's menu.
        let path: String?
    }

    // An iPhone shows five tabs, so the other areas are under More.
    private let tabs = [
        Tab(title: "Dashboard", symbol: "house", path: "/dashboard"),
        Tab(title: "Tournaments", symbol: "trophy", path: "/tournaments"),
        Tab(title: "Teams", symbol: "square.grid.2x2", path: "/teams"),
        Tab(title: "Opponents", symbol: "person.2", path: "/opponents"),
        Tab(title: "More", symbol: "ellipsis", path: nil),
    ]

    var onPageColor: ((UIColor) -> Void)?

    private let web = WebViewController()
    private let tabBar = UITabBar()
    private let haptics = UISelectionFeedbackGenerator()
    private var path = ""

    override func viewDidLoad() {
        super.viewDidLoad()

        web.onPageColor = { [weak self] in self?.onPageColor?($0) }
        web.onMessage = { [weak self] in self?.update($0) }
        addChild(web)
        web.view.frame = view.bounds
        web.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(web.view)
        web.didMove(toParent: self)

        tabBar.items = tabs.enumerated().map { index, tab in
            UITabBarItem(title: tab.title, image: UIImage(systemName: tab.symbol), tag: index)
        }
        tabBar.delegate = self
        tabBar.isHidden = true
        tabBar.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(tabBar)
        NSLayoutConstraint.activate([
            tabBar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            tabBar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            tabBar.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])

        #if DEBUG
        // For screenshots of the bar without signing in.
        if ProcessInfo.processInfo.environment["SHELL_SHOW_TABS"] == "1" {
            tabBar.isHidden = false
            tabBar.selectedItem = tabBar.items?.first
        }
        #endif
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        insetWebView()
    }

    /// Makes room for the bar in the web view's safe area, so the page scrolls under the glass but
    /// its last line and anything fixed to the bottom stay clear of it.
    private func insetWebView() {
        let height = tabBar.isHidden ? 0 : max(0, tabBar.frame.height - view.safeAreaInsets.bottom)
        if web.additionalSafeAreaInsets.bottom != height {
            web.additionalSafeAreaInsets.bottom = height
        }
    }

    private func update(_ state: [String: Any]) {
        #if DEBUG
        if ProcessInfo.processInfo.environment["SHELL_SHOW_TABS"] == "1" { return }
        #endif
        path = state["path"] as? String ?? ""
        tabBar.isHidden = !(state["tabs"] as? Bool ?? false)
        let index = tabs.firstIndex { tab in tab.path.map(isIn) ?? false } ?? tabs.count - 1
        tabBar.selectedItem = tabBar.items?[index]

        if let rgb = state["accent"] as? [Double], rgb.count == 3 {
            tabBar.tintColor = UIColor(
                red: rgb[0] / 255, green: rgb[1] / 255, blue: rgb[2] / 255, alpha: 1)
        }
        // The web app's theme can differ from the phone's.
        if let dark = state["dark"] as? Bool {
            view.window?.overrideUserInterfaceStyle = dark ? .dark : .light
        }
        view.setNeedsLayout()
    }

    private func isIn(_ area: String) -> Bool {
        path == area || path.hasPrefix("\(area)/")
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        haptics.selectionChanged()
        let script: String
        if let area = tabs[item.tag].path {
            script = "window.myvgcShell?.open('\(area)')"
        } else {
            script = "window.myvgcShell?.more()"
        }
        web.webView?.evaluateJavaScript(script)
    }
}
