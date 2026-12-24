# The iPhone and iPad app

A small native app with the whole game inside it. It runs offline, keeps saves in iOS's own storage,
vibrates through the iPhone's haptics and keeps the screen on while riding. It needs iOS 16.4 or later.

There is nothing to keep in step: every build copies in the current game.

## Put it on the App Store without a Mac

GitHub's Macs do the building (`.github/workflows/ios.yml`). You do these steps once, in a browser.

1. **Join the Apple Developer Program** at https://developer.apple.com/programs/ (99 US dollars a year).
2. **Reserve the app's id.** At https://developer.apple.com/account/resources/identifiers choose +, App IDs,
   App, and enter `com.unkownprodigy.rearbound`. Tick no extra capabilities.
   For a different id, change it first in `ios/Rearbound.xcodeproj/project.pbxproj` (it appears twice)
   and `ios/check.sh`. It can never change after the first upload.
3. **Create the app** at https://appstoreconnect.apple.com: Apps, +, New App, iOS, and pick that id.
   Under Business, accept any agreement that is waiting and declare your trader status
   (`store/listing.md` explains it).
4. **Make a key** in App Store Connect: Users and Access, Integrations, App Store Connect API, Team Keys, +.
   Give it the Admin role, which Apple needs for signing without a Mac. Download the `.p8` file; Apple
   offers it only once.
5. **Give GitHub the key.** In this repository: Settings, Secrets and variables, Actions, New repository
   secret. Never put these in a file or a chat.

   | Secret | What it is |
   |---|---|
   | `ASC_KEY` | everything in the `.p8` file, opened as text |
   | `ASC_KEY_ID` | the key's id, shown beside it |
   | `ASC_ISSUER_ID` | the issuer id, shown above the list of keys |
   | `APPLE_TEAM_ID` | the ten-character team id at https://developer.apple.com/account, Membership |

6. **Send it.** In this repository: Actions, iPhone app, Run workflow, tick "Send to App Store Connect".
   Within the hour it shows up in App Store Connect under TestFlight.
   If it stops after 15 minutes because no Mac was free, run it again with the other kind of Mac.
7. **Play it on your own phone** with Apple's TestFlight app before anyone else does.
8. **Switch on the privacy and support pages.** In this repository: Settings, Pages, Deploy from a branch,
   pick the branch `claude/upbeat-lamport-hh87hg` (the only one, so also the main one) and `/ (root)`. The pages are then at
   `https://unkownprodigy.github.io/Idk/privacy.html` and `.../support.html`.
9. **Fill in the listing** from `store/listing.md`, add the pictures from `store/`, choose the build,
   and press Add for Review.

For a later version, raise `MARKETING_VERSION` in the project file (it appears twice) and repeat step 6.
The build number goes up by itself.

## With a Mac

Open `Rearbound.xcodeproj` in Xcode 26 or later, choose your team under Signing, and press Run.

## What is where

- `App/Game.swift`: shows the game and connects it to iOS
- `bundle-game.sh`: copies the game in on every build
- `check.sh`: plays the app on a simulated iPhone and iPad after every change
- `store/`: listing text and screenshots
