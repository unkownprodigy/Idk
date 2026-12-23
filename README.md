# Wheelie Highway

A Roblox wheelie game: balance an electric dirt bike on its back wheel down a sunset
highway, earn cash for every second, and try not to snap the rear fender or loop out.

## Play it

1. On a computer, open `WheelieHighway.rbxlx` in Roblox Studio and press **Play**.
2. To put it online: **File > Publish to Roblox**.
3. To save progress: **Game Settings > Security > Enable Studio Access to API Services**.
   Published servers save without this; it is only for testing saves in Studio.

| Action | Keyboard | Gamepad |
|---|---|---|
| Gas / rear brake | W / S | R2 / L2 |
| Steer | A / D | Left stick |
| Lean back / forward | Space / Shift | Left stick down / up |
| Camera, get on/off, back to road | C, F, R | Y, B, X |

Phones get on-screen buttons.

**How to wheelie:** hold W + Space. As the needle nears green, let go of Space and feather
W. Going too far back? Tap S.

## Change it

- `src/shared/Config.luau`: power, grip, payouts, prices, colours, balance help
- `src/shared/WheeliePhysics.luau`: the riding model
- `tools/BikeBuilder.luau`, `tools/MapBuilder.luau`: the bike and the map
- `assets/motor_loop.wav`: upload it in Studio, then paste its ID into `MOTOR_SOUND_ID`

With [Lune](https://github.com/lune-org/lune) 0.10.4 installed:

```
lune run tests/physics   # checks the riding model
lune run tools/build     # rebuilds WheelieHighway.rbxlx, replacing any edits made in Studio
```

## Using official bike files

The bike is a hand-built stand-in made of parts, not manufacturer CAD. To swap in a
licensed mesh, import it, scale to 3 studs per metre, and weld its pieces to the
invisible `Root`, `RearHub`, `SteerHub`, `FrontHub` and `FenderHub` parts inside
`ReplicatedStorage.VargBike`. Start names with `Body` to make them paintable and
`BodyFender` to make them snap off.
