# Rearbound

A 3D browser game: balance an electric dirt bike on its back wheel. **Play** is a coastal highway with traffic,
boost ramps and a fender you can snap. **Open World** is the country inside that highway: hills, a dirt trail with
more ramps, and a light to ride to, then another. Every second on one wheel pays. The menus
are black and silver, the ride is in full colour on a sunny afternoon, and Settings has a switch for night.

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

Every ramp is a booster: it pushes him up the deck, throws him off the lip and brings him down faster than he came.
The next one in the same line is always further off than the fastest bike can fly.

## Open World

The land lies inside the highway's loop, and the highway and its traffic stay part of it. Here the lean steers the
bike for real, so it goes wherever you point it. A light stands somewhere ahead; reaching it pays $50, and each one
after that $10 more, up to $150. The arrow under the speed shows the way. Trees, rocks, ramp sides and the outer
barrier are solid.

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

- `js/config.js`: power, the ramps' boost, payouts, prices, colours, balance help
- `js/ramps.js`: ramp shapes and where they stand round the loop
- `js/land.js`: the open world: hills, trail, ramps, trees, rocks and lights
- `js/physics.js`: riding model; `js/score.js`: tricks, combos and goals (`npm test` checks all of these)
- `js/rider.js`: how his body moves on the bike, and the shape of each trick
- `js/bodies.js`: crash physics: rigid-body bike and fender, ragdoll rider (he is one while riding too, holding on by his hands and feet)
- `tools/make-rider.py`: sculpts the rider (skin, hair, clothes) from the character sheet in
  `tools/rider-ref.png` and `tools/rider-body.png` and writes
  `assets/rider.glb`, a standard rigged model
- `js/bike.js`: the bike, and posing the rider; `js/world.js`: sky, road, scenery
- `js/traffic.js`: how the other drivers behave (`npm test` checks it); `js/vehicles.js`: what they drive
- `js/night.js`: night and day: the switch, street lights, the glow round lamps and its reflections
- `js/studio.js`: the garage: lights and the mirror floor
- `js/main.js`: game loop, controls, camera, menus

The sky, asphalt, grass and bark photos in `assets/` are from Poly Haven (public domain, CC0).
The Roboto Condensed typeface (`assets/roboto-condensed*.woff2`) is by Google, SIL Open Font License 1.1. The menu picture
(`assets/menu.jpg`), the logo (`assets/logo.svg`) and the icons come from the owner's own menu design.

Progress is saved in the player's own browser (still under the game's first name, `wheelie-highway`, so nobody loses theirs), so scores can be edited by anyone who
tries. A public leaderboard would need a server.

`roblox/` holds the earlier Roblox Studio version. The browser game does not use it.
