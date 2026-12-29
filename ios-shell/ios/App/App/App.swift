import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    @State private var pageColor = UIColor.systemBackground

    var body: some Scene {
        WindowGroup {
            CapacitorView(pageColor: $pageColor)
                // Stay inside the safe area, as the installed web app does.
                .ignoresSafeArea(.keyboard)
                .background(Color(pageColor).ignoresSafeArea())
                .onOpenURL { url in
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}
