#!/bin/sh
# Does the C++ riding model do just what the web game's does, and does everything built on it hold together?
set -e
cd "$(dirname "$0")"; T=$(mktemp -d); S=../Plugins/Rearbound/Source/Rearbound; F="-std=c++20 -O2 -Wall -Wextra -Wshadow -Werror -Wno-misleading-indentation -I$S/Public"
for f in $S/Private/Ride*.cpp parity.cpp play.cpp world.cpp; do echo "$f"; done | xargs -P 4 -I{} sh -c 'c++ '"$F"' -c {} -o '"$T"'/$(basename {} .cpp).o'
L="$T/Ride*.o"; c++ "$T/parity.o" "$T/RideCore.o" -o "$T/parity"; c++ "$T/play.o" $L -o "$T/play"; c++ "$T/world.o" $L -o "$T/world"
node web.mjs "$T/web.txt"
"$T/parity" "$T/web.txt"            # step by step against the web game
"$T/play" "$@" & P=$!; "$T/world"   # the ride by script; and the crew, missions, police, menus, sky and replay
wait $P
