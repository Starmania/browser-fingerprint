#!/usr/bin/env bash
# Runs a command on a headless sway: a native Wayland session with one 1920x1080 virtual output and no
# input devices but a virtual keyboard, instead of an X server. Under X11, Chrome leaves keyboard focus in the address bar
# when a driver navigates away from the New Tab page over CDP, so document.hasFocus() is false; on a
# Wayland desktop (GNOME's included) the page gets focus, as it does here. Windows tile to the whole
# output, as a maximized window does. Xwayland is off, so every browser has to use Wayland itself.
#   with-sway.sh <command ...>
# The command's output and exit status come back once it is done. SWAY_LOG names a file for sway's
# own output.
set -u
command -v sway >/dev/null || { echo "with-sway.sh: sway is not installed" >&2; exit 127; }
# A headless sway has no keyboard, and on Wayland only the window holding keyboard focus is active, so
# a virtual one (vkbd/, never typing) goes on its seat first.
here=$(cd "$(dirname "$0")" && pwd)
vkbd=${SCRATCH:-$here/../../.automation}/bin/vkbd
[ -x "$vkbd" ] || "$here/vkbd/build.sh" "$vkbd" >/dev/null || { echo "with-sway.sh: could not build vkbd" >&2; exit 1; }
dir=$(mktemp -d -p "${TMPDIR:-/tmp}" sway.XXXXXX)
trap 'rm -rf "$dir"' EXIT
printf '%q ' "$@" > "$dir/cmd"
cat > "$dir/config" <<EOF
output HEADLESS-1 mode 1920x1080 position 0 0
xwayland disable
default_border none
default_floating_border none
focus_on_window_activation focus
for_window [title=".*"] floating disable
exec bash -c '"$vkbd" 2>"$dir/vkbd.log" & sleep 0.3; unset DISPLAY; export XDG_SESSION_TYPE=wayland SHOT_CMD=\${SHOT_CMD:-grim}; bash "$dir/cmd.sh" >"$dir/out" 2>"$dir/err"; echo \$? > "$dir/status"; swaymsg exit'
EOF
{ echo '#!/usr/bin/env bash'; cat "$dir/cmd"; echo; } > "$dir/cmd.sh"
env -u DISPLAY -u WAYLAND_DISPLAY -u SWAYSOCK WLR_BACKENDS=headless WLR_HEADLESS_OUTPUTS=1 WLR_LIBINPUT_NO_DEVICES=1 \
  WLR_RENDERER="${WLR_RENDERER:-pixman}" sway --unsupported-gpu -c "$dir/config" >"${SWAY_LOG:-/dev/null}" 2>&1
# Sway's children write to sway's own output, so the command's is replayed here once it is done.
cat "$dir/out" 2>/dev/null
cat "$dir/err" >&2 2>/dev/null
exit "$(cat "$dir/status" 2>/dev/null || echo 1)"
