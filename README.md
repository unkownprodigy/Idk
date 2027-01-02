# Rearbound

A 3D browser game: balance an electric dirt bike on its back wheel. There are six to ride, picked in the garage: a Stark VARG,
big and strong, a road version of it on smooth tyres, a STARK MAX in black and chrome with gothic crosses, a Surron, half the weight and
quicker to lift, and two fat-tyred city bikes, the Macfox X1 and the Super73. **Play** is a coastal highway with traffic,
boost ramps and a fender you can snap. **Open World** is the country inside that highway: hills, a dirt trail with
more ramps, and nowhere you have to be. Every second on one wheel pays. The menus
are black and silver, the ride is in full colour, and Settings picks the hour: sunset, after rain, a thunderstorm, day or night.

**Story** is four chapters of missions with the crew and a rival. **Missions** has twenty-two more, three challenges that change every day,
thirty coins hidden in the open world, and modes just for fun that stars open. They are written in `js/missions.js` and `js/tokens.js`.

**Burnouts, donuts, stoppies and drifts**: stopped or slow, hold W and S (or X) and the front brake holds while the back tyre spins, smokes and heats up. Steer to swing round in donuts. Let go of S while the tyre is hot for a harder start, or hold on until it pops. At speed, W, S and a direction is a drift, and S with Shift is a stoppie. On a phone the Nitro button turns into Burnout when you stop. All of it is worked out by `js/physics.js` from tyre forces. Smoke colours are in the garage, drag races are under Missions, and `js/trophies.js` has 26 trophies

**On the highway**: wheelie zones between blue signs pay more in a row; gold rings hang where the ramps throw you; three yellow speed cameras keep your best; a gold car turns up now and then and pays for a close pass. The checkered line starts a lap, and your best lap rides beside you as a ghost.

**In the garage**: motor sounds, horns, lights underneath, three saved looks, *Surprise me*, and upgrades for nitro, tires, insurance and sponsors. **For filming**: snow and fog, photo and replay filters, the light in photos, and a clean screen (P). Settings also has km/h and left-handed controls, and there is a gift to open every day.

**Nitro and levels**: riding on one wheel and doing tricks fills the blue bar that nitro (E) and slow motion (Q) run on. Combos, flips and escapes earn points
towards levels, and each level pays cash.
**Garage > Rider** picks a ready-made rider or makes one: skin, hair, beard, glasses, build.

## Run it

`npm start`, then open the address it prints. There is no build step, so any static host
works (GitHub Pages, Netlify and so on): upload `index.html`, `js/`, `assets/`, `icons/`, `vendor/`, `licenses.txt`,
`manifest.webmanifest` and `sw.js`. Opening
`index.html` by double-clicking does not work, because browsers block modules from files.
On GitHub: Settings, Pages, pick the branch and `/ (root)`, Save. Opened from there on a phone, Settings has **Add to Home Screen**; after the first
time it plays without a connection.
Three.js is bundled in `vendor/three/`, so nothing loads from other sites.

| | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Gas / brake | W / S | R2 / L2 | Gas button / joystick hard forward |
| Lean back / forward | Space / Shift | Left stick down / up | Joystick back / forward |
| Swerve, spin in the air | A / D | Left stick | Joystick sideways |
| Tricks (hold) | J, K, L, H; U, I, O, Y; N | Square, triangle, circle, cross; D-pad up for the knee ride | Slide from Gas on to a trick; the arrows button turns the page |
| First person | V | | Eye button |
| Camera, pause, sound | C, G, M | | Pause button |
| Get off the bike, get back on | F | D-pad down / Y | Walking man button / Ride |
| On foot: walk, run, jump, look | W A S D, Shift, Space, drag | Left stick, RB, A, right stick | Joystick (all the way runs), Jump, drag |
| On foot: talk, buy, answer | E, then 1 to 4 | X, then A, X, Y | Tap |

## Tricks and combos

On one wheel: knee knocker, one leg, no hands (his arms hang loose and the wind swings them) and hand drag (he hangs
off the side he is steering to, holds on with one hand and lays the other on the road). Then seat stand, high chair, side
saddle, lay back and knee ride (one knee on the seat, the other leg standing on its peg). In the air the
same buttons do a heel clicker, can-can, Superman and no hander, on top of flips and spins. Swerves, close
passes and jumping cars count too. Each different move raises the multiplier; repeating one of the
last few pays less. The combo is paid 1.3 seconds after both wheels come down, and lost in a crash.

Every ramp is a booster: it pushes him up the deck, throws him off the lip and brings him down faster than he came.
The next one in the same line is always further off than the fastest bike can fly.

## Open World

The land lies inside the highway's loop, and the highway and its traffic stay part of it. Here the lean steers the
bike for real, so it goes wherever you point it. At the far end is the city. Its cars (`js/streets.js`) stop at red
lights, give way on a left turn and brake for him. Trees, rocks, ramp sides, cars, buildings and the tunnel walls are solid. There are no barriers: he can ride off the road anywhere (`js/beyond.js`), over the promenade, beach, sea, pier, headland and downtown.

## Real maps

Open world opens the Maps page: Coast City, New York, Paris, Tokyo, the United States, France, an endless desert, and a map of the whole world to tap anywhere on.
Streets, buildings with their real heights, water, parks and street names come from OpenStreetMap through OpenFreeMap, and hills from Terrain Tiles, square by square as you ride. They need the internet; the desert doesn't. The time and weather there come from Open-Meteo: only the place on the map is sent, and Real weather on the map page turns it off.

The garage also has a BMX with no motor, a quad, a mini bike, and a rusty barn find that is put right part by part. Bikes get dirty and scratched; they can be washed, polished, geared and test-run.

**Create** holds what you make yourself: a trick, a wrap, a skatepark, a crew with its logo. Wraps, parks and scores can be sent to a friend as a link; everything is in the link, nothing is stored.
`js/auto.js` is the auto wheelie controller ($10,000 in the garage, Parts): Auto on the screen or Z turns it on and off.

`js/games.js` holds the other ways to play (Games on the menu): police chase, be the cop, rideout, game of BIKE, drag race, street races, motocross, endless run, the floor is lava, hill climb, avalanche, zombies, taxi, food runs, the Brooklyn Bridge wheelie and a stunt show. `js/party.js` has ten short ones, most of them on the airfield (`js/airfield.js`): bowling, slalom, car jump, red light green light, trick memory, perfect speed, balloon pop, coin rush, hot coffee and longest stoppie. `js/sky.js` is what flies overhead: balloons, a banner plane, an airship and the saucer. Each is a small object with a `step`. `js/actors.js` draws whoever they need: a pack of up to thirty riders, patrol cars, a helicopter, zombies and a passenger.

`js/places.js` lists the places built for stunts (skatepark, stadium, rooftops, subway, mall, moon, snow, bedroom, volcano, building site, hill), `js/arena.js` says what is solid in them and `js/stage.js` draws them. `js/stick.js` is the hop, grinding, wall rides, bar spins and tail whips.

`js/atlas.js` builds a square, `js/atlas-worker.js` fetches it beside the game, `js/globe.js` is the ground for the physics, `js/drive.js` the traffic, `js/abroad.js` draws it, `js/sights.js` holds the landmarks and `js/maps.js` the page.

## On foot

Round the city (`js/outlands.js` for the ground, `js/outlook.js` for how it looks) there is a mountain with a trail over the top, woods, a motocross
park with timed laps, an island behind a line of floating ramps, and a sea with a swell. `js/explore.js` has the 12 places to find and the map.

He can get off anywhere (not in a mission or with the police behind him) and walk: through the city, to the beach and
the pier, up on the roofs. Everybody can be talked to. There are 52 written characters, each with their own recorded lines; the rest of the
crowd says the same lines under other names, higher or lower and quicker or slower. Many have an errand: fetch, deliver, hold a wheelie, land a flip.
Every building has shops that open: twelve kinds of rooms with a keeper behind the counter. Only one room exists at a time, for the front he is near.

## Police

Every so often a patrol car turns up on the highway (`js/police.js`). Wheelie near it and it gives chase: get away and it pays, stop
and he is caught. The Police switch in Settings turns it off.

## On phones

The joystick appears wherever the left thumb lands and follows it. Phones get smaller shadows and a
resolution cap, which drop further if the frame rate falls below 27. On its own https site the game can be
added to the home screen and played offline (`manifest.webmanifest`, `sw.js`).

## On the App Store

`ios/` is the iPhone and iPad app: the same game, bundled. GitHub builds it, so no Mac is needed.
`ios/README.md` has the steps and `ios/store/` the listing and screenshots.

## Physics

`js/physics.js` has no animation in it, only forces. From the side, the frame is a rigid body on two wheels, and each wheel has its own
spring, damper, weight and spin. The motor turns the back wheel, the tyre pushes on the road for as long as it grips, and that push, acting
below the centre of mass, is what lifts the front. The rider is a separate weight that moves on the bike, and the motor, the brakes and the
landings throw him about. From behind, he leans the bike and the lean pulls it round: quick when slow, steady at speed. It runs 480 times a
second and takes about a hundredth of a millisecond a frame.

- **Wheelies**: a wheelie balances at about 46 degrees when slow and 29 flat out (44 and 26 on the Surron), because the wind helps to hold
  the front up. Nothing holds it there. Gas lifts the front, letting go drops it, and one that is left alone tips over sooner or later, whatever is held down.
- **Tyres**: grip rises with slip, peaks and falls away, so the back wheel spins, locks and slides. The road, the ramps, worn earth and
  grass all grip differently (`ground()` in `js/land.js`), and are smooth or rough.
- **Landings**: a hard one uses up the suspension, and then the rest of the blow goes into the frame. Coming down askew sets the bike
  weaving. A crash is a touch in the wrong place, sliding too far or turning over, never chance.
- **Riding help** (settings) works the gas, the brakes and his weight as a good rider would, within what they can do. Off, it is the bare bike.
- **Settings, Bike physics** has a slider each for weight, acceleration, top speed, suspension stiffness and damping, grip, wheelies and
  steering. `TUNING` in `js/config.js` says how far each one goes.
- **The bikes** differ in weight, length, balance, springs, brakes and power: `BIKES` in `js/config.js`.

`npm test` rides eight situations on each bike: normal riding, slow and fast wheelies, hard braking, sharp turns, uneven roads, and front-wheel and
back-wheel landings. Then it rides every ramp, every slider at both ends, and the open world. The figures in `js/config.js` are estimates, not the
manufacturer's data.

## Change it

- `js/config.js`: the bikes, power, suspension, tyres, steering, the ramps' boost, payouts, prices, colours, how much riding help does
- `js/ramps.js`: ramp shapes and where they stand round the loop
- `js/land.js`: the open world: hills, trail, ramps, trees and rocks; `js/town.js`: the plan of the city: streets, blocks, who stands where
- `js/physics.js`: riding model; `js/score.js`: tricks and combos (`npm test` checks all of these)
- `js/rider.js`: how his body moves on the bike, and the shape of each trick
- `js/bodies.js`: crash physics: rigid-body bike and fender, ragdoll rider (he is one while riding too, holding on by his hands and feet)
- `js/figure.js`: the rider on screen, near and far; `js/wardrobe.js`: helmets, masks, hats and clothes in other colours
- `js/crew.js`: how the riders who come along think and ride (the same physics as his); `js/mates.js`: what they look like
- `js/foot.js`: walking, running, climbing, what is in the way and that camera; `js/rooms.js`: the inside of the shops (`js/units.js` lists the fronts, `js/frame.js` says where their doors are)
- `js/locals.js`: who everybody is, conversations and errands; `js/folk.js`: what they say; `tools/voices.py` records `assets/voices/` and `js/when.js` from that
- `js/demo.js`: what the free demo leaves out. `DEMO=1 STORE=https://... node tools/one-file.mjs OUT.html` makes it; the game itself is always the full one
- `js/post.js`: the camera: glow, light in the air, motion blur, color grades; `js/night.js`: the mirror under a wet road and everything about night
- `js/phone.js`: messages and calls from the crew, followers, the blocks; `js/bee.js`: the Ultra Bee
- `js/wild.js`, `js/grow.js`: deer, camels, pigeons and what each season lays out; `js/season.js`: which one it is; `js/school.js`: the trick school
- `js/split.js`: two players on one screen; `js/live.js`: races against friends in the same game; `js/battle.js`: the weekend battle (online when `ONLINE` in `js/config.js` names where `server/worker.js` runs, otherwise against the city's crews)
- `tools/preload.mjs`: run it after adding a module, so that the game starts quickly
- `js/house.js`: your place, the garage and the house; `js/rails.js`: trains on the real maps; `js/movie.js`: cutting your own film
- `js/rigs.js`: the BMX, quad, mini bike and barn find; `js/dyno.js`: the test run
- `js/mods.js`: parts for the bikes and what he wears on his back; `js/verlet.js`: how cloth, chains, whips and tape hang and fly; `js/dash.js`: the bar screens
- `js/thrills.js`: letters to collect, slipstream, called tricks, perfect balance; `js/finery.js`: what they look like
- `js/garage.js`: everything to buy and the garage page; `js/livery.js`: wraps, rims and wheel lights on the bikes
- `js/online.js` and `server/worker.js`: playing together by code; `npx wrangler deploy` puts the game and its server on Cloudflare
- `server/pc/`: the same server for a Windows PC, started with a double-click. Put the one-file `index.html` (`tools/one-file.mjs`) next to it
- `js/friends.js`: riding with real friends who typed the same code
- `tools/make-rider.py`: sculpts the rider (skin, hair, clothes) from the character sheet in
  `tools/rider-ref.png` and `tools/rider-body.png` and writes `tools/rider.glb`, a standard rigged model.
  `tools/pack-rider.mjs` then turns that into what the game loads: `assets/rider.js` and the pictures beside it
- `js/bike.js`: the Stark VARG; and the STARK MAX (the same bike in black and chrome, with crosses); `js/surron.js`: the Surron; `js/moped.js`: the Macfox X1 and the Super73; `js/parts.js`: wheels, mudguards and paint they share
- `js/world.js`: sky, road, scenery; `js/city.js` and `js/signs.js`: downtown; `js/coast.js`: beach, pier, sea and tunnel; `js/kit.js`: what they are built with
- `js/people.js`: the crowd that stops to watch and film; `tools/people/` makes `assets/people.js`
- `js/traffic.js`: how the other drivers behave (`npm test` checks it); `js/vehicles.js`: what they drive
- `js/night.js`: night and day: the switch, street lights, the glow round lamps and its reflections
- `js/studio.js`: the garage: lights and the mirror floor
- `js/main.js`: game loop, controls, camera, menus

The sky, asphalt, grass and bark photos and the scanned trees, bushes and grasses (baked into `foliage.webp`) in `assets/` are from Poly Haven (public domain, CC0).
The Roboto Condensed typeface (`assets/roboto-condensed*.woff2`) is by Google, SIL Open Font License 1.1. The menu picture
(`assets/menu.jpg`), the logo (`assets/logo.svg`) and the icons come from the owner's own menu design.

Progress is saved in the player's own browser (still under the game's first name, `wheelie-highway`, so nobody loses theirs), so scores can be edited by anyone who
tries. A public leaderboard would need a server.

`roblox/` holds the earlier Roblox Studio version. The browser game does not use it.

## Steam

`steam/` wraps the game as a Windows app for Steam: see `steam/README.md`.
