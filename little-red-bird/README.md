# Little Red Bird

A gentle 3D flying game, made with love for Nana. A small red bird glides over hills, ponds and flowers, and gathers golden
stars. There is no timer, no score to beat and no way to lose.

## Play

It is a plain web page with no build step, but it must come from a web server (double-clicking `index.html` will not work):

    cd little-red-bird
    python3 -m http.server 8000      # then open http://localhost:8000

Any static host works, such as GitHub Pages. Nothing is downloaded from other sites: Three.js and the font are in the folder.

| | Phone or tablet | Computer |
|---|---|---|
| Flap | tap anywhere (hold to keep flapping) | SPACE, Up, or click |
| Turn | hold an arrow button, or slide a finger sideways | Left and Right, or A and D |
| Rest | Pause button | Escape or P |

If nobody touches anything, **Flying help** steers softly to the next star and round the trees. Settings also has music, sounds,
slower flying, and **Trees to fly around**: turn that off and the trees and fences go, so nothing is in the way. Every 30 stars
brings a rainbow. Settings and the star total are remembered on the device.

## How it is made

Every model, texture and sound is made by code. There are no model, picture or sound files.

| File | What it holds |
|---|---|
| `js/main.js` | game loop, flying, camera, controls, screens, settings |
| `js/bird.js` | the bird: about a thousand feathers, jointed wings, blinking, chirping |
| `js/terrain.js` | hills, ponds and meadows: a 768 m square that joins up with itself, so the world never ends |
| `js/flora.js` | grass, flowers, trees, bushes, reeds, lily pads |
| `js/scenery.js` | sky, clouds, far hills, sun, water, fences, title-screen branch, butterflies, distant birds, rainbow |
| `js/stars.js` | golden stars, always laid ahead of the bird, and sparkles |
| `js/audio.js` | the music-box waltz, birdsong, breeze, wing beats, chimes |
| `js/geo.js` | model-building helpers |

Phones get less grass and smaller shadows from the start, and a device that still struggles has detail lowered by itself.
To change the dedication, edit "Made with love for Nana" in `index.html`.

## Test

`node tests/play.cjs` plays the real game in a browser (needs Playwright). Add a name such as `trees` to run one part.
