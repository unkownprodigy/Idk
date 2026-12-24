import SwiftUI

@main
struct WheelieHighwayApp: App {
    @Environment(\.scenePhase) private var phase
    @StateObject private var game = Game()

    var body: some Scene {
        WindowGroup {
            GameView(game: game)
                .ignoresSafeArea()
                .background(Color("LaunchColor").ignoresSafeArea())
                .statusBarHidden()
                .persistentSystemOverlays(.hidden) // hides the home indicator
                .defersSystemGestures(on: .all) // a thumb near the edge steers, it doesn't leave the game
        }
        .onChange(of: phase) { now in
            if now != .active { game.halt() }
        }
    }
}
