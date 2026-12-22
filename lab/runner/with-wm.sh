#!/usr/bin/env bash
# Runs a command on the current X display with a window manager, when one is installed. Without one,
# no window ever has focus, so every page reports document.hasFocus() false, unlike any desktop.
#   with-wm.sh <command ...>
if command -v openbox >/dev/null; then
  openbox >/dev/null 2>&1 &
  wm=$!
  sleep 0.5
  "$@"
  status=$?
  kill $wm 2>/dev/null
  exit $status
fi
exec "$@"
