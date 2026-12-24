#!/bin/bash
# Installs the app on a simulated iPhone or iPad, plays it, and fails on any page error.
# Usage: check.sh path/to/WheelieHighway.app [iPhone|iPad]   (screenshots and logs land in shots/)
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

say() { echo "$(date +%T) $*"; }
limit() { perl -e 'alarm shift; exec @ARGV or exit 1' "$@"; } # macOS has no timeout command

play() { # shot name, what to wait for, most seconds, script
  say "playing $1"
  limit 30 xcrun simctl terminate "$device" $id >/dev/null 2>&1
  SIMCTL_CHILD_GAME_SCRIPT="$4" xcrun simctl launch --console-pty "$device" $id > "shots/$1.log" 2>&1 < /dev/null &
  for ((s = 0; s < $3; s += 2)); do grep -q "GAME $2" "shots/$1.log" && break; sleep 2; done
  sleep 3; limit 60 xcrun simctl io "$device" screenshot "shots/$1.png" >/dev/null 2>&1 || say "no screenshot"
  tr -d '\r' < "shots/$1.log" | grep '^GAME' | cut -c1-600 > lines
  while read -r line; do echo "::notice title=$1 after ${s}s::$line"; done < lines
  [ -s lines ] || head -c 1500 "shots/$1.log"
  # The simulator's borrowed graphics chip can drop out while loading; the game must recover by itself.
  if sed -n '/GAME READY/,$p' lines | grep -q 'GAME ERROR'; then echo "::error title=$1::page error"; bad=1; fi
  if ! grep -q "GAME $2" lines; then echo "::error title=$1::never got to $2"; bad=1; fi
}
kind='iPhone.*Pro Max'; name=phone
[ "${2:-iPhone}" = iPad ] && { kind='iPad Pro 13'; name=pad; }
device=$(xcrun simctl list devices available | tee shots/devices.txt | grep -E "$kind" | tail -1 | grep -oE '[0-9A-F]{8}-[0-9A-F-]{27}')
[ -n "$device" ] || { echo "::error::no simulator for $kind"; exit 1; }
say "starting $name $device"
limit 600 xcrun simctl bootstatus "$device" -b || { echo "::error::the simulator did not start"; exit 1; }
say "installing"
limit 240 xcrun simctl install "$device" "$app" || { echo "::error::could not install"; exit 1; }
play $name-menu READY 180 "$info"
play $name-ride RODE 240 "$ride"
play $name-again READY 180 "$info"
grep -q '"saved":777' lines && grep -q '"native":true' lines || { echo "::error title=$name::the save did not survive a restart"; bad=1; }
rm -f lines
say "done"
exit $bad
