import Capacitor
import GameKit
import UIKit

/// Weekly Board rankings on Game Center (docs/leaderboard-plan.md).
///
/// The board is a recurring leaderboard, `quizzical.weekly.board`: integer, best score, high to
/// low, starting Sunday 07:00 UTC with a 7-day duration and restart, the moment the app's week turns.
/// - signIn: quiet at launch (Game Center's own banner when already signed in); the sign-in sheet
///   is only shown when the player asks for the rankings.
/// - submit / myRank: only into the board period that starts at the given week's start, so a device
///   clock set a week off can't post one week's board onto another week's rankings. The week number
///   goes into the score's context for auditing.
@objc(LeaderboardPlugin)
public class LeaderboardPlugin: CAPPlugin, CAPBridgedPlugin, GKGameCenterControllerDelegate {
    public let identifier = "LeaderboardPlugin"
    public let jsName = "Leaderboard"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submit", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "myRank", returnType: CAPPluginReturnPromise),
    ]

    static let boardId = "quizzical.weekly.board"
    /// a period counts as the week's when it starts within this of the week's start
    static let periodSlack: TimeInterval = 10 * 60

    private var signInSheet: UIViewController?
    private var waiting: [CAPPluginCall] = []
    private var handlerSet = false

    @objc func signIn(_ call: CAPPluginCall) {
        let interactive = call.getBool("interactive") ?? false
        let local = GKLocalPlayer.local
        if local.isAuthenticated { return call.resolve(["signedIn": true]) }
        if interactive, let sheet = signInSheet {
            signInSheet = nil
            waiting.append(call)
            return present(sheet)
        }
        waiting.append(call)
        // GameKit already answered (no sheet on offer, e.g. Game Center off in Settings): say so now
        guard !handlerSet else { return answerWaiting() }
        handlerSet = true
        // GameKit calls this again whenever the sign-in state changes
        local.authenticateHandler = { [weak self] sheet, _ in
            guard let self = self else { return }
            if let sheet = sheet {
                self.signInSheet = sheet
                let interactiveCalls = self.waiting.filter { $0.getBool("interactive") ?? false }
                if !interactiveCalls.isEmpty {
                    self.signInSheet = nil
                    self.present(sheet)
                    return
                }
            }
            self.answerWaiting()
        }
    }

    private func answerWaiting() {
        let signedIn = GKLocalPlayer.local.isAuthenticated
        let calls = waiting
        waiting = []
        calls.forEach { $0.resolve(["signedIn": signedIn]) }
    }

    private func present(_ vc: UIViewController) {
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.viewController?.present(vc, animated: true)
        }
    }

    /// this week's period of the recurring board, or nil when Game Center is on another period
    private func board(weekStartMs: Double, _ done: @escaping (GKLeaderboard?, String?) -> Void) {
        guard GKLocalPlayer.local.isAuthenticated else { return done(nil, "signed out") }
        GKLeaderboard.loadLeaderboards(IDs: [Self.boardId]) { boards, error in
            guard let board = boards?.first else { return done(nil, error?.localizedDescription ?? "no board") }
            let weekStart = Date(timeIntervalSince1970: weekStartMs / 1000)
            if board.type == .recurring, let start = board.startDate,
               abs(start.timeIntervalSince(weekStart)) > Self.periodSlack {
                return done(nil, "board period starts \(start), week starts \(weekStart)")
            }
            done(board, nil)
        }
    }

    @objc func submit(_ call: CAPPluginCall) {
        guard let score = call.getInt("score"), let week = call.getInt("week"),
              let weekStartMs = call.getDouble("weekStartMs") else {
            return call.reject("score, week and weekStartMs are required")
        }
        board(weekStartMs: weekStartMs) { board, problem in
            guard let board = board else { return call.resolve(["posted": false, "reason": problem ?? ""]) }
            board.submitScore(score, context: week, player: GKLocalPlayer.local) { error in
                call.resolve(["posted": error == nil, "reason": error?.localizedDescription ?? ""])
            }
        }
    }

    @objc func myRank(_ call: CAPPluginCall) {
        guard let weekStartMs = call.getDouble("weekStartMs") else { return call.reject("weekStartMs is required") }
        board(weekStartMs: weekStartMs) { board, _ in
            guard let board = board else { return call.resolve(["rank": NSNull()]) }
            board.loadEntries(for: [GKLocalPlayer.local], timeScope: .allTime) { local, _, _ in
                if let rank = local?.rank, rank > 0 { call.resolve(["rank": rank]) } else { call.resolve(["rank": NSNull()]) }
            }
        }
    }

    @objc func show(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, GKLocalPlayer.local.isAuthenticated else { return call.resolve() }
            let vc = GKGameCenterViewController(leaderboardID: Self.boardId, playerScope: .global, timeScope: .allTime)
            vc.gameCenterDelegate = self
            self.bridge?.viewController?.present(vc, animated: true)
            call.resolve()
        }
    }

    public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }
}
