#!/usr/bin/env bash
# Runs every client in the matrix against a live server and saves each session.
#   SCRATCH=.automation BASE=https://localhost:8443 lab/runner/run_all.sh <output dir> [target ...]
# Targets are launch.py specs (raw:chrome, bun:pw-chrome-headed, py:nodriver-headed, ...); with none,
# all of them run. Each run gets a temporary profile and a headless display (sway, or Xvfb). Start the server with the
# certificates pull.sh made, so raw browsers trust it:
#   C=$SCRATCH/ca; go run . -checks lab/vendors -cert $C/localhost.chain.pem,$C/fp-check.chain.pem -key $C/localhost.key,$C/fp-check.key
# -checks adds the vendor replicas; without it a run has no vendor verdicts. Its second site is
# fp-check.localhost, on the same port as BASE.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$1; shift
mkdir -p "$OUT"
export BASE=${BASE:-https://localhost:8443}

RAW=(chrome chrome-beta cft chromium edge brave vivaldi opera firefox firefox-deb firefox-distro pw-firefox camoufox mullvad tor
  raw:chrome:headless raw:firefox:headless)
JS=(pw-chromium-headless-shell pw-chromium-new-headless pw-chromium-headed pw-chrome-headless pw-chrome-headed
  pw-edge-headed pw-firefox-headless pw-firefox-headed pw-webkit-headless pw-webkit-headed
  patchright-chromium-headless patchright-chrome-headed rebrowser-pw-chrome-headed
  puppeteer-cft-headless puppeteer-cft-shell puppeteer-chrome-headed puppeteer-firefox-headless
  puppeteer-firefox-headed puppeteer-stealth-chrome-headed rebrowser-puppeteer-chrome-headed
  puppeteer-real-browser-headed undetected-browser-headed lightpanda-puppeteer)
# puppeteer-real-browser loads a native module Bun can't run, so it also runs under Node.
DOM=(node:puppeteer-real-browser-headed bun:jsdom node:jsdom deno:jsdom bun:happy-dom node:happy-dom deno:happy-dom)
PY=(selenium-chrome-headless selenium-chrome-headed selenium-firefox-headless selenium-firefox-headed
  nodriver-headed zendriver-headed seleniumbase-uc-headed camoufox-headless camoufox-headed pydoll-headed
  drissionpage-headed botasaurus-headed)
PYU=(undetected-chromedriver-headed undetected-playwright-headed undetected-geckodriver-headed
  selenium-driverless-headed)

if [ $# -gt 0 ]; then
  TARGETS=("$@")
else
  TARGETS=("${RAW[@]}" "${JS[@]/#/bun:}" "${DOM[@]}" "${PY[@]/#/py:}" "${PYU[@]/#/pyu:}")
fi
# REAL_DISPLAY=1 runs on the desktop the script was started from, with its own screen and GPU, for a
# reference that looks like a person's browser; windows open and close on that screen.
# Otherwise each client gets a headless display of its own: sway by default (with-sway.sh), a native
# Wayland session as on a current desktop, or Xvfb with openbox when sway is missing or
# DISPLAY_SERVER=xvfb. Under X11, a page a driver opens over CDP from the New Tab page never gets
# focus (Chrome leaves it in the address bar), so every such client reports "visible but not focused";
# under Wayland it gets focus, as on GNOME. Runs before 2026-12-17 used Xvfb.
if [ "${REAL_DISPLAY:-}" = 1 ]; then
  DISPLAY_WRAP=()
elif [ "${DISPLAY_SERVER:-sway}" = sway ] && command -v sway >/dev/null; then
  DISPLAY_WRAP=("$HERE/with-sway.sh")
else
  DISPLAY_WRAP=(xvfb-run -a -s "-screen 0 1920x1080x24" env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE "$HERE/with-wm.sh")
fi
for t in "${TARGETS[@]}"; do
  name=${t//:/-}
  name=${name#raw-}
  sid=$(timeout 150 \
    "${DISPLAY_WRAP[@]}" "$HERE/env.sh" python3 "$HERE/launch.py" "$t" 2>"$OUT/$name.err" | tail -1)
  if [[ "$sid" =~ ^[0-9a-f]{32}$ ]]; then
    curl -s --cacert "${SCRATCH:-.automation}/ca/ca.pem" "$BASE/api/session/$sid" -o "$OUT/$name-session.json"
    # How a driver clicked the widget's checkbox (launch.py): its own element click, or by position.
    how=$(sed -n 's/^click [^ ]* //p' "$OUT/$name.err" | tail -1)
    rm -f "$OUT/$name.err"
    echo "OK   $name $sid${how:+ click=$how}"
  else
    echo "FAIL $name: $(grep -vE '^\s*$' "$OUT/$name.err" | tail -2 | cut -c1-300 | tr '\n' ' ')"
  fi
done
