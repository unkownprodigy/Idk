#!/bin/bash
# Installs the app on a simulated iPhone or iPad, plays it, and fails on any page error.
# Usage: check.sh path/to/Rearbound.app [iPhone|iPad]   (screenshots and logs land in shots/)
set -uo pipefail
app="$1"; id=com.unkownprodigy.rearbound; bad=0
cd "$(dirname "$0")"; mkdir -p shots

report='const report = (name, more) => { const s = getComputedStyle(document.documentElement); log(name, { size: [innerWidth, innerHeight], safe: ["--t", "--r", "--b", "--l"].map(k => parseFloat(s.getPropertyValue(k))), waited: Math.round(performance.now()), cash: game.state.save.cash, native: !!window.savedGame, ...more }); };'
menu="$report"' report("READY", { audio: navigator.audioSession && navigator.audioSession.type, font: document.fonts.check("700 20px Roboto Condensed") });'
start="$report"' const press = (c, on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: c })), tap = q => document.querySelector(q).click();
Object.assign(game.state.save, { learned: true, gas: true, flipped: true, tricked: true }); report("READY");
// A ride counts once he has held a wheelie for a second, however slow the machine. A dropped chip pauses the game: ride on.
const ride = (then, button = "#start") => { tap(button); if (button === "#start") game.set({ x: 21 }); let frames = 0, best = 0, from = performance.now(), told = false;
(function hold() { frames++; const r = game.state.ride, e = (r.rel - r.balance + r.pitchVel * 0.3) * 57.3; press("KeyW", e < 4); press("Space", e < -4); press("ShiftLeft", e > 4); press("KeyS", e > 12); best = Math.max(best, game.state.score.time); if (!told && game.page === "pause") tap("#resume");
if (!told && best >= 1 && performance.now() - from > 15000) { told = true; then({ mode: game.state.mode, open: game.state.free, wheelie: +best.toFixed(1), fps: Math.round(frames / (performance.now() - from) * 1000), quality: +game.state.ratio.toFixed(2) }); }
requestAnimationFrame(hold); })(); };'
# Rides, then saves some cash by way of the settings page.
upright="$start"' ride(more => { game.state.save.cash = 777; tap("#shop"); tap("#pause [data-go=settings]"); tap("#mute"); tap("#mute"); tap("#settings .back"); tap("#resume"); report("RODE", more); });'
# The garage has its own lights and a mirror floor.
garage="$report"' const tap = q => document.querySelector(q).click(); report("READY"); tap("#title [data-go=garage]"); setTimeout(() => report("SHOWN", { page: game.page }), 4000);'
# The open world: sideways on the iPhone.
open="$start"' ride(more => report("RODE", more), "#roam");'
sideways="$start"' webkit.messageHandlers.game.postMessage({ sideways: true }); (function turn() { innerWidth > innerHeight ? ride(more => report("RODE", more), "#roam") : setTimeout(turn, 200); })();'

say() { echo "$(date +%T) $*"; }
limit() { perl -e 'alarm shift; exec @ARGV or exit 1' "$@"; } # macOS has no timeout command

# The simulator's borrowed graphics chip can drop out at any moment, which the app logs as DROPPED. The game must then
# go on or start itself again, so what counts is that the thing waited for came after its last start. Any ERROR is a fault.
settled() { tr -d '\r' < "$1" | awk -v want="GAME $2" '/^GAME READY/ { ok = 0 } index($0, want) == 1 { ok = 1 } END { exit !ok }'; }

# A busy simulator can ignore a request for minutes. If the old copy of the app is still there,
# launching only brings that one back to the front, and nothing new is tried.
running() { pgrep -f 'Rearbound[.]app/Rearbound' >/dev/null; }
stop() {
  local n; for n in 1 2 3 4 5 6; do running || return; limit 30 xcrun simctl terminate "$device" $id >/dev/null 2>&1; sleep 2; done
  running && { say "it would not close, so it is made to"; pkill -9 -f 'Rearbound[.]app/Rearbound'; sleep 2; }
}

play() { # shot name, what to wait for, most seconds, script
  local turn s; for turn in first second; do
    say "playing $1"
    stop
    SIMCTL_CHILD_GAME_SCRIPT="$4" xcrun simctl launch --console-pty "$device" $id > "shots/$1.log" 2>&1 < /dev/null &
    for ((s = 0; s < 240; s += 2)); do running && break; sleep 2; done # until it has opened
    for ((s = 0; s < $3; s += 2)); do settled "shots/$1.log" "$2" && break; sleep 2; done
    sleep 3; limit 60 xcrun simctl io "$device" screenshot "shots/$1.png" >/dev/null 2>&1 || say "no screenshot"
    tr -d '\r' < "shots/$1.log" | grep '^GAME' | cut -c1-600 > lines
    while read -r line; do echo "::notice title=$1 after ${s}s::$line"; done < lines
    [ -s lines ] || head -c 1500 "shots/$1.log"
    if grep -q '^GAME ERROR' lines; then echo "::error title=$1::page error"; bad=1; return; fi
    settled lines "$2" && return
    # Nothing wrong on the page, so it may be a stalled simulator. Said out loud, and tried just once more.
    [ $turn = first ] && echo "::warning title=$1::did not get to $2 the first time"
  done
  echo "::error title=$1::never got to $2"; bad=1
}
kind='iPhone.*Pro Max'; name=phone
[ "${2:-iPhone}" = iPad ] && { kind='iPad Pro 13'; name=pad; }
device=$(xcrun simctl list devices available | tee shots/devices.txt | grep -E "$kind" | tail -1 | grep -oE '[0-9A-F]{8}-[0-9A-F-]{27}')
[ -n "$device" ] || { echo "::error::no simulator for $kind"; exit 1; }
say "starting $name $device"
limit 600 xcrun simctl bootstatus "$device" -b || { echo "::error::the simulator did not start"; exit 1; }
say "installing"
for try in 1 2 3; do limit 240 xcrun simctl install "$device" "$app" && break; [ $try = 3 ] && { echo "::error::could not install"; exit 1; }; say "again"; sleep 10; done
play $name-menu READY 300 "$menu"
play $name-garage SHOWN 180 "$garage"
play $name-ride RODE 240 "$upright"
play $name-again READY 180 "$menu"
# At least what was saved: the ride before may have paid something on top.
start=$(grep 'GAME READY' lines | tail -1); kept=$(echo "$start" | grep -oE '"cash":[0-9]+' | cut -d: -f2)
[ "${kept:-0}" -ge 777 ] && echo "$start" | grep -q '"native":true' || { echo "::error title=$name::the save did not survive a restart"; bad=1; }
# An iPad app may not turn its own window, so only the iPhone is tried sideways.
if [ $name = phone ]; then play $name-sideways RODE 240 "$sideways"; else play $name-open RODE 240 "$open"; fi
# The home screen, to see the icon and its name.
stop
sleep 4; limit 60 xcrun simctl io "$device" screenshot "shots/$name-home.png" >/dev/null 2>&1
rm -f lines
kill $(jobs -p) 2>/dev/null
limit 90 xcrun simctl shutdown "$device"
say "done"
exit $bad
