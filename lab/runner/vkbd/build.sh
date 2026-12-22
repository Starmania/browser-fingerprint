#!/usr/bin/env bash
# Builds vkbd into $1 (default: $SCRATCH/bin/vkbd). Needs gcc, wayland-scanner and libwayland-client.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-${SCRATCH:-.automation}/bin/vkbd}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
wayland-scanner client-header "$here/virtual-keyboard-unstable-v1.xml" "$tmp/virtual-keyboard-unstable-v1-client-protocol.h"
wayland-scanner private-code "$here/virtual-keyboard-unstable-v1.xml" "$tmp/virtual-keyboard-unstable-v1-protocol.c"
mkdir -p "$(dirname "$out")"
gcc -O2 -Wall -Wextra -Wno-unused-parameter -I"$tmp" -o "$out.new" "$here/vkbd.c" "$tmp/virtual-keyboard-unstable-v1-protocol.c" $(pkg-config --cflags --libs wayland-client)
mv "$out.new" "$out"
echo "$out"
