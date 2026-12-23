# Wheelie highway

A 3D browser game: balance an electric dirt bike on its back wheel down a sunset highway,
dodge traffic, earn cash for every second, and try not to snap the rear fender.

## Run it

`npm start`, then open the address it prints. There is no build step, so any static host
works (GitHub Pages, Netlify and so on): upload `index.html` and `js/`. Opening
`index.html` by double-clicking does not work, because browsers block modules from files.
Three.js and the font load from public CDNs.

| | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Gas / rear brake | W / S | R2 / L2 | Gas / Brake |
| Lean back / forward | Space / Shift | Left stick down / up | Slide the gas thumb down / up |
| Steer | A / D | Left stick | Left / Right |
| Camera, garage, sound | C, G, M | | Top buttons |

## Change it

- `js/config.js`: power, payouts, prices, colours, balance help
- `js/physics.js`: riding model and scoring (`npm test` checks it)
- `js/bike.js`: bike and rider; `js/world.js`: sky, road, scenery, cars
- `js/main.js`: game loop, controls, camera, garage

Progress is saved in the player's own browser, so scores can be edited by anyone who
tries. A public leaderboard would need a server.

`roblox/` holds the earlier Roblox Studio version. The browser game does not use it.
