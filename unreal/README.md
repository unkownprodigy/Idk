# Rearbound in Unreal Engine

A plugin that drops into any Unreal project. It holds the riding in C++ (the same sums as the web game), the city, the highway, both bikes, the rider, the traffic and the sounds, and a script that makes the materials and lights the level.

**State of it:** written without Unreal at hand. The riding, the shader code and the shapes have been checked outside Unreal (see "Checks"). The parts that talk to Unreal itself have not been compiled or run in it yet, so expect a round or two of small fixes the first time. Made with 5.9 in mind.

## Putting it in

1. Close Unreal. Get this repository, and copy `unreal/Plugins/Rearbound` into your project so that you have `YourProject/Plugins/Rearbound/Rearbound.uplugin`. (Make the `Plugins` folder if there is none.)
2. You need a C++ compiler: Visual Studio with "Game development with C++" on Windows, or Xcode on a Mac. If your project has no C++ in it yet, open it without the plugin first, choose Tools > New C++ Class, make any empty one, close Unreal, and then do step 1.
3. Open the project. It offers to build the missing Rearbound module: say Yes. If that fails, build from Visual Studio or Xcode instead, and send me the first few red errors.
4. In the menu bar: **Rearbound > Build the highway: sunset** (or day, rain, night). No menu? In the Output Log, change "Cmd" to "Python" and type `import rearbound_setup; rearbound_setup.run('sunset')`. The first time takes a while. What it could not do shows up as yellow lines that begin with "Rearbound".
5. Restart the editor once, open `Plugins/Rearbound Content/Maps/Highway`, and press Play.

The script changes two things in the project itself, in `Config/DefaultEngine.ini`: it turns on the features below, and it makes the highway the map that opens. The old file stays beside it as `DefaultEngine.before-rearbound.ini`. Running it again rebuilds the materials and the things it put in the level; whatever you added to the level stays.

## Riding

| | Keys | Gamepad |
|---|---|---|
| Throttle, brake | W, S or up, down | triggers |
| Steer | A, D or left, right | left stick |
| Lean back, lean forward | Space, Shift | left stick back, forward |
| Tricks: knee knocker, one leg, no hands, hand drag; seat stand, high chair, side saddle, lay back (others in the air) | J K L H; U I O Y | the four buttons, and with the left shoulder held |
| Camera | C, or V for his eyes | right shoulder |
| Other bike, motor | B, N | |
| Riding help, music | T, M | |

## The graphics

- Lumen for bounced light and reflections, virtual shadow maps, Nanite for the solid shapes, TSR
- A real sky with clouds, haze that light shines through, and a sun at the height of the web game's
- Every street light is a real light with a shadow (MegaLights)
- Road: worn lane paint, wheel tracks, oil, tar, crossings, and puddles in the rain
- Windows with rooms behind them, some of them lit
- Lacquered paint on the cars and bikes, light through the leaves, moving waves

All of it is in `Content/Python/rearbound_setup.py`; `TIMES` at the top sets the light. If it runs slowly, lower the level of Engine Scalability first.

## Not brought over yet

Story and missions, playing online, the garage and shop, Open World, the crew, the police, the replay clips and the touch controls.

## Checks (none of them needs Unreal)

- `sh tests/run.sh`: the C++ riding against the web game's, step by step, and then 18 minutes of scripted riding looking for anything impossible
- `python3 tests/setup_dry.py`: the setup script from end to end against a stand-in for Unreal
- `tools/`: how `Import/` is made from the web game (`export.cjs world|bikes|rider`, `poses.py`, `sounds.py`)
