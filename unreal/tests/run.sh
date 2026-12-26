#!/bin/sh
# Does the C++ riding model do just what the web game's does?
set -e
cd "$(dirname "$0")"; T=$(mktemp -d); S=../Plugins/Rearbound/Source/Rearbound
node web.mjs "$T/web.txt"
c++ -std=c++20 -O2 -Wall -Wextra -Wshadow -Werror -I$S/Public parity.cpp $S/Private/RideCore.cpp -o "$T/parity"
"$T/parity" "$T/web.txt"
# Then the whole game, played by script.
c++ -std=c++20 -O2 -Wall -Wextra -Wshadow -Werror -I$S/Public play.cpp $S/Private/Ride*.cpp -o "$T/play"
"$T/play" "$@"
