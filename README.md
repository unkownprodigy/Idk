# Wheelie highway

A 3D browser game: balance an electric dirt bike on its back wheel down a coastal highway at golden hour,
dodge traffic, earn cash for every second, and try not to snap the rear fender.

## Run it

`npm start`, then open the address it prints. There is no build step, so any static host
works (GitHub Pages, Netlify and so on): upload `index.html`, `js/`, `assets/`, `icons/`, `vendor/`, `licenses.txt`,
`manifest.webmanifest` and `sw.js`. Opening
`index.html` by double-clicking does not work, because browsers block modules from files.
Three.js is bundled in `vendor/three/`, so nothing loads from other sites.

| | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Gas / brake | W / S | R2 / L2 | Gas button / joystick hard forward |
| Lean back / forward | Space / Shift | Left stick down / up | Joystick back / forward |
| Swerve, spin in the air | A / D | Left stick | Joystick sideways |
| Tricks (hold) | J, K, L | Square, triangle, circle | Slide from Gas on to a trick |
| First person | V | | Eye button |
| Camera, pause, sound | C, G, M | | Pause button |

## Tricks and combos

On one wheel: knee knocker, one leg, one hand (one leg and one hand go together). In the air the
same buttons do a heel clicker, can-can and Superman, on top of flips and spins. Swerves, close
passes and jumping cars count too. Each different move raises the multiplier; repeating one of the
last few pays less. The combo is paid 1.3 seconds after both wheels come down, and lost in a crash.
Goals (pause screen) pay extra.

## On phones

The joystick appears wherever the left thumb lands and follows it. Phones get smaller shadows and a
resolution cap, which drop further if the frame rate falls below 27. On its own https site the game can be
added to the home screen and played offline (`manifest.webmanifest`, `sw.js`).

## On the App Store

`ios/` is the iPhone and iPad app: the same game, bundled. GitHub builds it, so no Mac is needed.
`ios/README.md` has the steps and `ios/store/` the listing and screenshots.

## Physics

`js/physics.js` steps a rigid bike on two sprung, damped wheels 480 times a second in SI
units. Drive, brakes, tyre grip, drag, suspension and the fender all act as forces where
they really apply, so wheelies, squat, dive, skids and landings come out of the sums.
Riding help (settings) adds a trained rider's reflexes on top; switch it off for the bare bike.
The figures in `js/config.js` are estimates, not the manufacturer's data.

## Change it

- `js/config.js`: power, payouts, prices, colours, balance help
- `js/ramps.js`: ramp shapes and where they stand round the loop
- `js/physics.js`: riding model; `js/score.js`: tricks, combos and goals (`npm test` checks both)
- `js/rider.js`: how his body moves on the bike, and the shape of each trick
- `js/bodies.js`: crash physics: rigid-body bike and fender, ragdoll rider (he is one while riding too, holding on by his hands and feet)
- `tools/make-rider.py`: sculpts the rider (skin, hair, clothes) from the character sheet in
  `tools/rider-ref.png` and `tools/rider-body.png` and writes
  `assets/rider.glb`, a standard rigged model
- `js/bike.js`: the bike, and posing the rider; `js/world.js`: sky, road, scenery
- `js/traffic.js`: how the other drivers behave (`npm test` checks it); `js/vehicles.js`: what they drive
- `js/main.js`: game loop, controls, camera, menus

The sky, asphalt, grass and bark photos in `assets/` are from Poly Haven (public domain, CC0).
The Saira typeface (`assets/saira*.woff2`) is by Omnibus-Type, SIL Open Font License 1.1. The loading
pictures (`assets/load*.jpg`) were shot in the game.

Progress is saved in the player's own browser, so scores can be edited by anyone who
tries. A public leaderboard would need a server.

`roblox/` holds the earlier Roblox Studio version. The browser game does not use it.
