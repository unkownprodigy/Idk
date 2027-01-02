# Little Red Bird

A gentle 3D flying game, made with love for Nana. A small red bird glides over hills, ponds and flowers, and gathers golden
stars. There is no timer, no score to beat and no way to lose.

## Play

It is a plain web page with no build step, but it must come from a web server (double-clicking `index.html` will not work):

    cd little-red-bird
    python3 -m http.server 8000      # then open http://localhost:8000

Any static host works, such as GitHub Pages. Nothing is downloaded from other sites: Three.js, the font and all pictures are in the folder.

| | Phone or tablet | Computer |
|---|---|---|
| Flap | tap anywhere (hold to keep flapping) | SPACE, Up, or click |
| Turn | hold an arrow button, or slide a finger sideways | Left and Right, or A and D |
| Rest | Pause button | Escape or P |

If nobody touches anything, **Flying help** steers softly to the next star and round the trees. Settings also has music, sounds,
slower flying, and **Trees to fly around**: turn that off and the single trees and fences go, so nothing is in the way (she always
glides over the woods). **Changing weather** gives a ten-minute day with sunrise, sunset and passing showers; off, it stays a fine morning.
Every 30 stars brings a rainbow. Settings and the star total are remembered on the device.

## How it is made

Ground, bark, leaves, flowers, rocks and logs come from photographs and scans of real ones, in `assets/` (see `assets/CREDITS.md`).
The trees are grown by code, twig by twig. The bird and every sound are made by code too.

| File | What it holds |
|---|---|
| `js/main.js` | game loop, flying, camera, controls, screens, settings |
| `js/bird.js` | the bird: about a thousand feathers, jointed wings, blinking, chirping |
| `js/terrain.js` | hills, ponds and meadows: a 768 m square that joins up with itself, so the world never ends |
| `js/nature.js` | what all of nature shares: wind, mist, cloud shadows, and loading |
| `js/sky.js` | sunlight scattered through air, clouds, time of day, weather, rain, far hills, rainbow |
| `js/trees.js` | trees grown branch by branch, where the woods are, and simpler versions for the distance |
| `js/plants.js` | grass, flowers, ferns, fallen leaves, mossy rocks, logs, sticks, reeds, lily pads |
| `js/scenery.js` | water and reflections, fences, title-screen branch, drifting leaves, butterflies, distant birds |
| `js/stars.js` | golden stars, always laid ahead of the bird, and sparkles |
| `js/audio.js` | a slow piano lullaby, birdsong, breeze, rain, wing beats, chimes |
| `js/geo.js` | model-building helpers |

Phones get less grass and smaller shadows from the start, and a device that still struggles has detail lowered by itself.
To change the dedication, edit "Made with love for Nana" in `index.html`.

## Test

`node tests/play.cjs` plays the real game in a browser (needs Playwright). Add a name such as `trees` to run one part.
