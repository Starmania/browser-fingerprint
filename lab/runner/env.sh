# Paths to everything pull.sh fetched, for drive.mjs, drive.py and launch.py. Source it, or run it
# with a command (see the end of the file).
# A binary that is missing leaves its variable empty, and the targets using it fail with that name.
SCRATCH=$(cd "${SCRATCH:-.automation}" && pwd)
export SCRATCH
first() { for f in "$@"; do [ -e "$f" ] && { echo "$f"; return; }; done; }
S=$SCRATCH
export CHROME_BIN=$S/chrome-deb/root/opt/google/chrome/chrome
export CHROME_BETA_BIN=$S/chrome-beta/root/opt/google/chrome-beta/chrome
export EDGE_BIN=$S/edge/root/opt/microsoft/msedge/msedge
export BRAVE_BIN=$S/brave/root/opt/brave.com/brave/brave
export VIVALDI_BIN=$S/vivaldi/root/opt/vivaldi/vivaldi
export OPERA_BIN=$S/opera/root/usr/lib/x86_64-linux-gnu/opera-stable/opera
export CFT_BIN=$(first "$S"/cft/chrome/linux-*/chrome-linux64/chrome)
export CFT_SHELL_BIN=$(first "$S"/cft/chrome-headless-shell/linux-*/chrome-headless-shell-linux64/chrome-headless-shell)
export CFT_DRIVER_BIN=$(first "$S"/cft/chromedriver/linux-*/chromedriver-linux64/chromedriver)
export PLAYWRIGHT_BROWSERS_PATH=$S/pw/browsers
export PW_CHROMIUM_BIN=$(ls -d "$S"/pw/browsers/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1)
export PW_FIREFOX_BIN=$(first "$S"/pw/browsers/firefox-*/firefox/firefox)
export FIREFOX_BIN=$S/firefox/firefox/firefox
export FIREFOX_DEB_BIN=$S/firefox-deb/root/usr/lib/firefox/firefox
# Ubuntu ships Firefox as a snap; /snap/bin/firefox is its launcher.
export FIREFOX_DISTRO_BIN=$(first /usr/lib/firefox/firefox /snap/bin/firefox)
# Camoufox 159 renamed its binary camoucat-bin.
# Camoufox is now Camoucat: its library fetches into ~/.cache/camoucat, older ones into ~/.cache/camoufox.
export CAMOUFOX_BIN=$(first "$HOME"/.cache/camoucat/browsers/official/*/camoucat-bin "$HOME"/.cache/camoufox/browsers/official/*/camoucat-bin "$HOME"/.cache/camoufox/browsers/official/*/camoufox-bin)
export MULLVAD_BIN=$S/mullvad-browser/browser/Browser/mullvadbrowser
export TOR_BIN=$S/tor-browser/browser/Browser/firefox
export LIGHTPANDA_BIN=$S/bin/lightpanda
export DENO_BIN=$S/bin/deno
export GECKODRIVER_BIN=$S/bin/geckodriver
[ -x "$S/node/bin/node" ] && export PATH=$S/node/bin:$PATH
export PY=$S/py/bin/python
export PY_UNDETECTED=$S/py-undetected/bin/python
export CA_PEM=$S/ca/ca.pem
export PUPPETEER_CACHE_DIR=$S/pup/cache
export SE_CACHE_PATH=$S/selenium
# Profiles go beside the tools: /tmp can be a small tmpfs with a per-user quota.
export TMPDIR=$S/tmp
mkdir -p "$TMPDIR"
unset S
# Run as a script with a command, it runs that command with these variables:
#   SCRATCH=.automation tools/automation/env.sh python3 tools/automation/launch.py chrome
[ $# -gt 0 ] && exec "$@"
true
