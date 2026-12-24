#!/bin/bash
# Installs the app on a simulated iPhone and iPad, plays it, and fails on any page error.
# Usage: check.sh path/to/WheelieHighway.app   (screenshots and logs land in shots/)
set -uo pipefail
app="$1"; id=com.unkownprodigy.wheeliehighway; bad=0
cd "$(dirname "$0")"; mkdir -p shots

info='const s = getComputedStyle(document.documentElement);
log("READY", { size: [innerWidth, innerHeight], safe: ["--t", "--r", "--b", "--l"].map(k => s.getPropertyValue(k)), waited: Math.round(performance.now()), saved: game.state.save.cash, native: !!window.savedGame, audio: navigator.audioSession && navigator.audioSession.type, font: document.fonts.check("900 20px Saira") });'
ride="$info"' const press = (c, on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: c }));
Object.assign(game.state.save, { learned: true, flipped: true, tricked: true }); document.getElementById("start").click(); game.set({ x: 21 });
let frames = 0, best = 0, from = performance.now(), told = false;
(function hold() { frames++; const r = game.state.ride, e = r.pitch * 57.3 + r.pitchVel * 17.2 - 47; press("KeyW", e < 4); press("Space", e < -4); press("ShiftLeft", e > 4); press("KeyS", e > 12); best = Math.max(best, game.state.score.time);
if (!told && performance.now() - from > 15000) { told = true; game.state.save.cash = 777; document.getElementById("shop").click(); document.getElementById("resume").click(); document.querySelector("#mute").click(); document.querySelector("#mute").click(); log("RODE", { mode: game.state.mode, wheelie: best, fps: Math.round(frames / 15), quality: game.state.ratio, calls: game.info.render.calls }); }
requestAnimationFrame(hold); })();'

play() { # device, shot name, seconds, script
  xcrun simctl terminate "$1" $id >/dev/null 2>&1
  SIMCTL_CHILD_GAME_SCRIPT="$4" xcrun simctl launch --console-pty "$1" $id > "shots/$2.log" 2>&1 &
  sleep "$3"; xcrun simctl io "$1" screenshot "shots/$2.png" >/dev/null 2>&1
  tr -d '\r' < "shots/$2.log" | grep '^GAME' | tee /dev/stderr | cut -c1-600 | while read -r line; do echo "::notice title=$2::$line"; done
  grep -q 'GAME ERROR' "shots/$2.log" && { echo "::error title=$2::page error"; bad=1; }
  grep -q 'GAME READY' "shots/$2.log" || { echo "::error title=$2::the game did not start"; bad=1; }
}
for kind in 'iPhone.*Pro Max' 'iPad Pro 13'; do
  device=$(xcrun simctl list devices available | grep -E "$kind" | tail -1 | grep -oE '[0-9A-F-]{36}')
  [ -n "$device" ] || { echo "::error::no simulator for $kind"; bad=1; continue; }
  name=phone; case "$kind" in iPad*) name=pad;; esac
  xcrun simctl bootstatus "$device" -b >/dev/null
  xcrun simctl install "$device" "$app"
  play "$device" $name-menu 60 "$info"
  play "$device" $name-ride 75 "$ride"
  grep -q 'GAME RODE' shots/$name-ride.log || { echo "::error title=$name::it never finished the ride"; bad=1; }
  play "$device" $name-again 30 "$info"
  grep -q '"saved":777,"native":true' shots/$name-again.log || { echo "::error title=$name::the save did not survive a restart"; bad=1; }
  xcrun simctl shutdown "$device"
done
exit $bad
