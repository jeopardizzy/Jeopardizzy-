import Capacitor
import UIKit

/// The app's web view controller: registers the plugins that live in the App target itself.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(LeaderboardPlugin())
    }
}
