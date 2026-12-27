# Rearbound in Unreal Engine

A plugin that drops into any Unreal project. It holds the riding in C++ (the same sums as the web game), the city, the highway, both bikes, the rider, the crew, the police, the story and missions, the garage, the traffic and the sounds, and a script that makes the materials and lights the level.

**State of it:** written without Unreal at hand. The riding, the shader code and the shapes have been checked outside Unreal (see "Checks"). The parts that talk to Unreal itself have not been compiled or run in it yet, so expect a round or two of small fixes the first time. Made with 5.9 in mind.

## Putting it in

1. Close Unreal. Get this repository, and copy `unreal/Plugins/Rearbound` into your project so that you have `YourProject/Plugins/Rearbound/Rearbound.uplugin`. (Make the `Plugins` folder if there is none.)
2. You need a C++ compiler: Visual Studio with "Game development with C++" on Windows, or Xcode on a Mac. If your project has no C++ in it yet, open it without the plugin first, choose Tools > New C++ Class, make any empty one, close Unreal, and then do step 1.
3. Open the project. It offers to build the missing Rearbound module: say Yes. If that fails, build from Visual Studio or Xcode instead, and send me the first few red errors.
4. In the menu bar: **Rearbound > Build the highway: sunset** (or day, rain, night: that is only how it looks in the editor; in play the day goes round by itself). No menu? In the Output Log, change "Cmd" to "Python" and type `import rearbound_setup; rearbound_setup.run('sunset')`. The first time takes a while. What it could not do shows up as yellow lines that begin with "Rearbound".
5. Restart the editor once, open `Plugins/Rearbound Content/Maps/Highway`, and press Play.

The script changes two things in the project itself, in `Config/DefaultEngine.ini`: it turns on the features below, and it makes the highway the map that opens. The old file stays beside it as `DefaultEngine.before-rearbound.ini`. Running it again rebuilds the materials and the things it put in the level; whatever you added to the level stays.

## Letting Claude work in the editor

Unreal 5.9 comes with Epic's own Unreal MCP plugin (marked Experimental), which lets Claude Code on the same computer build, change and test things in the open project.

1. Edit > Plugins: check that **Unreal MCP** is on, turn on **All Toolsets**, and restart the editor.
2. In the editor's Cmd box, type `ModelContextProtocol.GenerateClientConfig ClaudeCode`. It writes `.mcp.json` in the project's folder.
3. Leave the editor open, and start Claude Code in that folder. `/mcp` should list `unreal-mcp` as connected.

It only listens on this computer and has no password, so don't open its port to the network. Save the project, or commit it, before letting anything change it.

## Riding

| | Keys | Gamepad |
|---|---|---|
| Throttle, brake | W, S or up, down | triggers |
| Steer | A, D or left, right | left stick |
| Lean back, lean forward | Space, Shift | left stick back, forward |
| Tricks: knee knocker, one leg, no hands, hand drag; seat stand, high chair, side saddle, lay back (others in the air) | J K L H; U I O Y | the four buttons, and with the left shoulder held |
| Nitro, slow motion (both use the bar in the corner, which wheelies and tricks fill) | E, Q | press the left stick, the right stick |
| Camera | C, or V for his eyes | right shoulder |
| Time and weather | G | |
| Replay, photo | R, P | View button for the replay |
| Menu | Tab (Escape stops Play in the editor) | Menu button |

In the menus: up, down, Enter, and Backspace to go back; or the mouse, or a tap.

On a touch screen the buttons appear with the first touch: the left thumb steers and leans wherever it lands, the right one has gas, brake, nitro, slow motion and the tricks (MORE for the other four).

## What is in it

- **Crew:** three friends ride beside you and wheelie, swerve and do tricks by themselves
- **Story and missions:** 16 story missions and 22 others, with races, duels, lights to ride through and three stars each
- **Police:** patrol cars that chase; stop beside one for too long and you are busted
- **Garage:** both bikes, stronger motors, paint, clothes colours, lights under the bike and coloured tyre smoke, bought with what you earn
- **Rider:** 13 whole riders, or your own mix of skin, hair and its color, beard, build, helmets and hats, glasses, hoodie, pants, shoes and gloves. The crew have their own looks
- **Levels** for every trick, flip and escape, each with a present, and a page of records
- **Close calls** in slow motion (can be turned off), rumble on a gamepad, and edges that blur with speed
- **Coins** along the road, and **three things to do** that change every day
- **Nitro**, **slow motion**, a **replay** with five cameras, and a **photo mode**
- **A day that goes round**: sunset, day, night, after rain and a storm with thunder
- Sparks, smoke, spray, tyre marks, cheering, three songs

## The graphics

- Lumen for bounced light and reflections, virtual shadow maps, Nanite for the solid shapes, TSR
- A real sky with clouds, haze that light shines through, and a sun that moves; at dusk the street lights, windows and headlights come on
- The road gets wet and dries by itself, with puddles, and rings where the drops fall
- Sparks that light the road, smoke that the light falls on, red and blue light from the patrol cars, a light under each bike
- Every street light is a real light with a shadow (MegaLights)
- Road: worn lane paint, wheel tracks, oil, tar, crossings, and puddles in the rain
- Windows with rooms behind them, some of them lit
- Lacquered paint on the cars and bikes, light through the leaves, plants that sway in the wind, moving waves

All of it is in `Content/Python/rearbound_setup.py`; `TIMES` at the top sets the light. If it runs slowly, lower the level of Engine Scalability first.

## Not brought over yet

Playing online, Open World, wraps and colored rims, and saving a replay as a video.

## Checks (none of them needs Unreal)

- `sh tests/run.sh`: the C++ riding against the web game's, step by step, then 18 minutes of scripted riding looking for anything impossible, and then a bot that rides with the crew, plays every mission, runs from the police and presses any key in the menus
- `python3 tests/setup_dry.py`: the setup script from end to end against a stand-in for Unreal
- `tools/`: how `Import/` is made from the web game (`export.cjs world|bikes|gear|rider`, `poses.py`, `sounds.py`)
