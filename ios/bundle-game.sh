#!/bin/bash
# Xcode runs this on every build: copies the web game into the app.
set -euo pipefail
from="$(cd "$(dirname "$0")/.." && pwd)"
to="${TARGET_BUILD_DIR:?run by Xcode}/${UNLOCALIZED_RESOURCES_FOLDER_PATH:?run by Xcode}/www"
rm -rf "$to"
mkdir -p "$to"
cp -R "$from/index.html" "$from/licenses.txt" "$from/js" "$from/assets" "$from/vendor" "$to/"
