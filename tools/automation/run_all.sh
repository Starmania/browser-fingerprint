#!/usr/bin/env bash
# Runs every automation target against a live server and saves each session.
#   SCRATCH=.automation tools/automation/run_all.sh <output dir> [target ...]
# Each run gets a temporary profile and a virtual display. On a Wayland desktop, headed Chrome still
# opens on the real screen: it finds the default socket even with WAYLAND_DISPLAY unset. Headed Firefox
# does use the virtual display, so its screen and GPU values reflect Xvfb, not the machine.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$1; shift
mkdir -p "$OUT"
BASE=${BASE:-https://localhost:8443}
export BASE
export CHROME_BIN=$SCRATCH/chrome-deb/root/opt/google/chrome/chrome
export FIREFOX_BIN=${FIREFOX_BIN:-/usr/lib/firefox/firefox}
export PLAYWRIGHT_BROWSERS_PATH=$SCRATCH/pw/browsers
export PUPPETEER_CACHE_DIR=$SCRATCH/pup/cache
export SE_CACHE_PATH=$SCRATCH/selenium
export UV_CACHE_DIR=$SCRATCH/uv
export PUPPETEER_EXECUTABLE_PATH_CFT=$SCRATCH/cft/chrome-linux64/chrome
# Profiles go beside the tools: /tmp can be a small tmpfs with a per-user quota.
export TMPDIR=$SCRATCH/tmp
mkdir -p "$TMPDIR"
unset WAYLAND_DISPLAY
PY_DEPS=(--with selenium --with undetected-chromedriver --with nodriver --with setuptools)
JS=(pw-chromium-headless-shell pw-chromium-new-headless pw-chromium-headed pw-chrome-headless pw-chrome-headed patchright-chrome-headed puppeteer-cft-headless puppeteer-chrome-headed puppeteer-stealth-chrome-headed pw-firefox-headless pw-firefox-headed puppeteer-firefox-headless)
PY=(selenium-chrome-headless selenium-chrome-headed selenium-firefox-headless selenium-firefox-headed undetected-chromedriver-headed nodriver-headed)
[ $# -gt 0 ] && TARGETS=("$@") || TARGETS=("${JS[@]}" "${PY[@]}" pw-chromium-headless-shell#2 pw-chrome-headed#2 pw-firefox-headless#2)
for entry in "${TARGETS[@]}"; do
  t=${entry%%#*}
  name=${entry/\#/-run}
  if [[ " ${PY[*]} " == *" $t "* ]]; then
    cmd=(uv run --no-project "${PY_DEPS[@]}" python "$HERE/drive.py" "$t")
    cwd=$SCRATCH/pup
  else
    # Bun resolves imports from the script's directory, so run a copy beside the installed packages.
    cp "$HERE/drive.mjs" "$SCRATCH/pup/drive.mjs"
    cmd=(bun "$SCRATCH/pup/drive.mjs" "$t")
    cwd=$SCRATCH/pup
  fi
  sid=$(cd "$cwd" && timeout 150 xvfb-run -a -s "-screen 0 1920x1080x24" "${cmd[@]}" 2>"$OUT/$name.err" | tail -1)
  if [[ "$sid" =~ ^[0-9a-f]{32}$ ]]; then
    curl -sk "$BASE/api/session/$sid" -o "$OUT/$name-session.json"
    rm -f "$OUT/$name.err"
    echo "OK   $name $sid"
  else
    echo "FAIL $name: $(grep -vE '^\s*$' "$OUT/$name.err" | tail -2 | cut -c1-220 | tr '\n' ' ')"
  fi
done
