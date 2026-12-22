#!/usr/bin/env bash
# Saves the whole screen as a PNG by reading the display's framebuffer (ffmpeg kmsgrab), for desktops
# that refuse screenshots to other programs, such as GNOME on Wayland. Reading the framebuffer needs
# root: the sudo password comes from $SUDO_PASS, never from a file.
#   SUDO_PASS=... shot-kms.sh <out.png>
# The framebuffer is tiled and 10-bit on Intel GPUs, so Vulkan untiles it before the download.
set -eu
out=$1
card=${KMS_CARD:-$(ls /dev/dri/card* | head -1)}
# Root may not open a file another user made in sticky /tmp, so ffmpeg creates it in a fresh directory.
dir=$(mktemp -d)
tmp=$dir/shot.png
printf '%s\n' "${SUDO_PASS:?set SUDO_PASS}" | sudo -S -p '' ffmpeg -nostdin -hide_banner -loglevel error -y \
  -device "$card" -f kmsgrab -i - -frames:v 1 \
  -vf "hwmap=derive_device=vulkan,hwdownload,format=${KMS_FORMAT:-x2rgb10le},format=rgb24" "$tmp"
printf '%s\n' "$SUDO_PASS" | sudo -S -p '' chown "$(id -u):$(id -g)" "$tmp"
mv "$tmp" "$out"
rmdir "$dir"
