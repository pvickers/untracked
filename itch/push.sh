#!/bin/bash
# Build and patch the itch.io game: ./push.sh 1.1.4   Needs butler on the PATH (itch.io/docs/butler), signed in with `butler login`
set -e; cd "$(dirname "$0")"; [ -n "$1" ] || { echo "give a version"; exit 1; }
node build.mjs "$1" | tail -1; butler push --if-changed dist vibefun/untracked:html5 --userversion "$1"
