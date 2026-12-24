# Wheelie highway

A 3D browser game: balance an electric dirt bike on its back wheel down a coastal highway at golden hour,
dodge traffic, earn cash for every second, and try not to snap the rear fender.

## Run it

`npm start`, then open the address it prints. There is no build step, so any static host
works (GitHub Pages, Netlify and so on): upload `index.html`, `js/`, `assets/`, `icons/`,
`manifest.webmanifest` and `sw.js`. Opening
`index.html` by double-clicking does not work, because browsers block modules from files.
Three.js and the font load from public CDNs.

| | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Gas / rear brake | W / S | R2 / L2 | Right thumb: hold / slide to the top |
| Lean back / forward | Space / Shift | Left stick down / up | Right thumb down / up |
| Steer | A / D | Left stick | Left thumb |
| Camera, garage, sound | C, G, M | | Top buttons |

## On phones

Thumb pads appear wherever you touch. Phones get smaller shadows and a resolution cap,
which drop further if the frame rate falls below 27. On its own https site the game can be
added to the home screen and played offline (`manifest.webmanifest`, `sw.js`).

## Physics

`js/physics.js` steps a rigid bike on two sprung, damped wheels 480 times a second in SI
units. Drive, brakes, tyre grip, drag, suspension and the fender all act as forces where
they really apply, so wheelies, squat, dive, skids and landings come out of the sums.
Riding help (garage) adds a trained rider's reflexes on top; switch it off for the bare bike.
The figures in `js/config.js` are estimates, not the manufacturer's data.

## Change it

- `js/config.js`: power, payouts, prices, colours, balance help
- `js/ramps.js`: ramp shapes and where they stand round the loop
- `js/physics.js`: riding model and scoring (`npm test` checks it)
- `js/bodies.js`: crash physics: rigid-body bike and fender, ragdoll rider (he is one while riding too, holding on by his hands and feet)
- `tools/make-rider.py`: sculpts the rider (skin, hair, clothes) from the character sheet in
  `tools/rider-ref.png` and `tools/rider-body.png` and writes
  `assets/rider.glb`, a standard rigged model
- `js/bike.js`: the bike, and posing the rider; `js/world.js`: sky, road, scenery, cars
- `js/main.js`: game loop, controls, camera, garage

The sky, asphalt, grass and bark photos in `assets/` are from Poly Haven (public domain, CC0).

Progress is saved in the player's own browser, so scores can be edited by anyone who
tries. A public leaderboard would need a server.

`roblox/` holds the earlier Roblox Studio version. The browser game does not use it.
