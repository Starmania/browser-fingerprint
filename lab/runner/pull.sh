#!/usr/bin/env bash
# Downloads every client the matrix runs against the service: browsers, automation frameworks, and
# non-browser HTTP clients and JS runtimes. Nothing is installed system-wide; everything lands in
# $SCRATCH (default .automation, which is gitignored). Steps are independent and skip what is
# already there, so a rerun only fetches what failed or is missing.
#   SCRATCH=.automation tools/automation/pull.sh [step ...]
set -u
SCRATCH=$(mkdir -p "${SCRATCH:-.automation}" && cd "${SCRATCH:-.automation}" && pwd)
HERE=$(cd "$(dirname "$0")" && pwd)
FP_ROOT=${FP_ROOT:-$(cd "$HERE/../.." && pwd)}
export PLAYWRIGHT_BROWSERS_PATH=$SCRATCH/pw/browsers
export UV_CACHE_DIR=${UV_CACHE_DIR:-$HOME/.cache/uv}
export TMPDIR=$SCRATCH/tmp
mkdir -p "$TMPDIR" "$SCRATCH/dl" "$SCRATCH/bin"
VERSIONS=$SCRATCH/versions.txt

ok() { echo "OK   $1${2:+ $2}"; echo "$1 ${2:-}" >>"$VERSIONS"; }
fail() { echo "FAIL $1: $2"; }
# A transfer cut midway (curl's --retry doesn't cover it) resumes where it stopped, up to five times.
get() {
  local i
  for i in 1 2 3 4 5; do curl -fsSL --retry 3 -C - -o "$2" "$1" && return 0; done
  return 1
}

# The newest package in an apt repository's Packages index, as "version filename".
apt_latest() {
  curl -fsSL "$1/dists/$2/${COMPONENT:-main}/binary-amd64/Packages" | awk -v p="$3" '
    /^Package: /{pkg=$2} /^Version: /{v=$2} /^Filename: /{if (pkg==p) print v, $2}' | sort -V | tail -1
}

# Extracts a .deb from an apt repository into $SCRATCH/<dir>/root.
deb() {
  local name=$1 repo=$2 dist=$3 pkg=$4 dir=$SCRATCH/$1
  [ -d "$dir/root" ] && { ok "$name" "$(cat "$dir/version")"; return; }
  local line; line=$(apt_latest "$repo" "$dist" "$pkg") || { fail "$name" "no package index"; return; }
  [ -z "$line" ] && { fail "$name" "package $pkg not in index"; return; }
  set -- $line
  mkdir -p "$dir" && get "$repo/$2" "$dir/pkg.deb" && dpkg-deb -x "$dir/pkg.deb" "$dir/root" && rm "$dir/pkg.deb" &&
    echo "$1" >"$dir/version" && ok "$name" "$1" || fail "$name" "download or extract"
}

step_js() {
  # Node packages, run with bun from this directory (bun resolves imports beside the script).
  mkdir -p "$SCRATCH/pup" && cd "$SCRATCH/pup" || return
  [ -f package.json ] || echo '{"name":"matrix","private":true,"type":"module"}' >package.json
  bun add playwright patchright rebrowser-playwright puppeteer puppeteer-core rebrowser-puppeteer-core \
    puppeteer-extra puppeteer-extra-plugin-stealth jsdom happy-dom undici got-scraping axios node-fetch \
    @puppeteer/browsers >/dev/null 2>"$TMPDIR/bun.err" || { fail js "$(tail -2 "$TMPDIR/bun.err")"; return; }
  ok js "$(jq -r '.dependencies | to_entries | map("\(.key)@\(.value)") | join(" ")' package.json)"
}

step_pw_browsers() {
  cd "$SCRATCH/pup" || return
  for b in chromium chromium-headless-shell firefox webkit; do
    bunx playwright install "$b" >/dev/null 2>"$TMPDIR/pw-$b.err" && ok "pw-$b" || fail "pw-$b" "$(tail -1 "$TMPDIR/pw-$b.err")"
  done
  # patchright pins its own chromium build; it can also drive the Chrome binary, so this is optional.
  bunx patchright install chromium >/dev/null 2>&1 && ok patchright-chromium || fail patchright-chromium "see bunx patchright install"
  ls "$PLAYWRIGHT_BROWSERS_PATH" >>"$VERSIONS"
}

step_cft() {
  # Chrome for Testing: chrome, chrome-headless-shell and chromedriver of the same stable build.
  cd "$SCRATCH/pup" || return
  for b in chrome chrome-headless-shell chromedriver; do
    bunx @puppeteer/browsers install "$b@stable" --path "$SCRATCH/cft" 2>"$TMPDIR/cft.err" | tail -1 | sed "s/^/OK   cft-$b /" ||
      fail "cft-$b" "$(tail -1 "$TMPDIR/cft.err")"
  done
}

step_chrome() { deb chrome-deb https://dl.google.com/linux/chrome/deb stable google-chrome-stable; }
step_chrome_beta() { deb chrome-beta https://dl.google.com/linux/chrome/deb stable google-chrome-beta; }
step_edge() { deb edge https://packages.microsoft.com/repos/edge stable microsoft-edge-stable; }
step_brave() { deb brave https://brave-browser-apt-release.s3.brave.com stable brave-browser; }
step_vivaldi() { deb vivaldi https://repo.vivaldi.com/archive/deb stable vivaldi-stable; }
# Mozilla's own deb, as installed from packages.mozilla.org. Ubuntu's firefox package only installs
# the snap, which can't reach a virtual display started outside it.
step_firefox_deb() { deb firefox-deb https://packages.mozilla.org/apt mozilla firefox; }

step_opera() { COMPONENT=non-free deb opera https://deb.opera.com/opera-stable stable opera-stable; }

step_firefox() {
  # Mozilla's own build, so the matrix does not depend on the distribution's packaging.
  local dir=$SCRATCH/firefox
  if [ ! -x "$dir/firefox/firefox" ]; then
    mkdir -p "$dir" && get 'https://download.mozilla.org/?product=firefox-latest-ssl&os=linux64&lang=en-US' "$dir/ff.tar.xz" &&
      tar -xf "$dir/ff.tar.xz" -C "$dir" && rm "$dir/ff.tar.xz" || { fail firefox "download or extract"; return; }
  fi
  ok firefox "$(sed -n 's/^Version=//p' "$dir/firefox/application.ini" | head -1)"
}

# Tor Browser and Mullvad Browser publish their current release in a downloads.json.
tor_like() {
  local name=$1 json=$2 dir=$SCRATCH/$1
  if [ ! -d "$dir/browser" ]; then
    local meta url; meta=$(curl -fsSL "$json") || { fail "$name" "no downloads.json"; return; }
    url=$(jq -r '.downloads["linux-x86_64"].ALL.binary // .downloads["linux-x86_64"]["en-US"].binary' <<<"$meta")
    mkdir -p "$dir" && get "$url" "$dir/b.tar.xz" && tar -xf "$dir/b.tar.xz" -C "$dir" && rm "$dir/b.tar.xz" &&
      mv "$dir"/*-browser* "$dir/browser" && jq -r .version <<<"$meta" >"$dir/version" || { fail "$name" "download or extract"; return; }
  fi
  ok "$name" "$(cat "$dir/version")"
}
step_tor() { tor_like tor-browser https://aus1.torproject.org/torbrowser/update_3/release/downloads.json; }
step_mullvad() { tor_like mullvad-browser https://cdn.mullvad.net/browser/update_responses/update_1/release/downloads.json; }

step_lightpanda() {
  # A headless browser written for automation, with its own DOM and V8; served over CDP.
  local f=$SCRATCH/bin/lightpanda
  [ -x "$f" ] || { get https://github.com/lightpanda-io/browser/releases/download/nightly/lightpanda-x86_64-linux "$f" && chmod +x "$f"; } ||
    { fail lightpanda download; return; }
  ok lightpanda "$("$f" version 2>/dev/null | head -1)"
}

step_node() {
  # Node, for the targets run under it, on machines that have none (nvm's is not on a
  # non-interactive PATH). env.sh puts $SCRATCH/node/bin first on PATH when it exists.
  if [ ! -x "$SCRATCH/node/bin/node" ]; then
    if command -v node >/dev/null && [ -z "${FORCE_NODE:-}" ]; then
      ok node "system $(node --version)"; return
    fi
    local base=https://nodejs.org/dist/latest-v24.x name
    name=$(curl -fsSL "$base/SHASUMS256.txt" | awk '/linux-x64.tar.xz$/{print $2}') || { fail node "no release index"; return; }
    get "$base/$name" "$SCRATCH/dl/node.tar.xz" && mkdir -p "$SCRATCH/node" &&
      tar -xf "$SCRATCH/dl/node.tar.xz" -C "$SCRATCH/node" --strip-components=1 && rm "$SCRATCH/dl/node.tar.xz" ||
      { fail node "download or extract"; return; }
  fi
  ok node "$("$SCRATCH/node/bin/node" --version)"
}

step_geckodriver() {
  # Selenium uses the first geckodriver on PATH, and Ubuntu's is a snap shim: confined, with a private
  # /tmp where the virtual display's socket is not visible. The matrix uses its own.
  local f=$SCRATCH/bin/geckodriver tag
  if [ ! -x "$f" ]; then
    tag=$(curl -fsSLI -o /dev/null -w '%{url_effective}' https://github.com/mozilla/geckodriver/releases/latest) &&
      tag=${tag##*/} &&
      get "https://github.com/mozilla/geckodriver/releases/download/$tag/geckodriver-$tag-linux64.tar.gz" "$SCRATCH/dl/gd.tar.gz" &&
      tar -xzf "$SCRATCH/dl/gd.tar.gz" -C "$SCRATCH/bin" && rm "$SCRATCH/dl/gd.tar.gz" || { fail geckodriver download; return; }
  fi
  ok geckodriver "$("$f" --version | head -1)"
}

step_deno() {
  local f=$SCRATCH/bin/deno
  if [ ! -x "$f" ]; then
    get https://github.com/denoland/deno/releases/latest/download/deno-x86_64-unknown-linux-gnu.zip "$SCRATCH/dl/deno.zip" &&
      unzip -qo "$SCRATCH/dl/deno.zip" -d "$SCRATCH/bin" && rm "$SCRATCH/dl/deno.zip" || { fail deno download; return; }
  fi
  ok deno "$("$f" --version | head -1)"
}

step_py() {
  # One environment for every Python client; frameworks that download their own browser do so here.
  local venv=$SCRATCH/py
  [ -x "$venv/bin/python" ] || uv venv -q --python 3.13 "$venv" || { fail py "uv venv"; return; }
  uv pip install -q --python "$venv/bin/python" selenium undetected-chromedriver nodriver zendriver seleniumbase \
    'camoufox[geoip]' pydoll-python DrissionPage botasaurus-driver \
    requests httpx aiohttp curl_cffi tls-client rnet primp niquests setuptools 2>"$TMPDIR/py.err" ||
    { fail py "$(tail -2 "$TMPDIR/py.err")"; return; }
  ok py "$(uv pip list --python "$venv/bin/python" 2>/dev/null | awk 'NR>2{printf "%s@%s ", $1, $2}')"
  "$venv/bin/python" -m camoufox fetch >/dev/null 2>"$TMPDIR/camoufox.err" && ok camoufox-browser ||
    fail camoufox-browser "$(tail -1 "$TMPDIR/camoufox.err")"
}

# The "undetected" family. They pin older framework versions, so they get their own environments.
# Left out on trust grounds: npm undetected-puppeteer (a handful of weekly downloads, pulls axios),
# PyPI undetected-selenium (an unmodified packaging template around undetected-chromedriver), and npm
# undetected-chromedriver (a security takedown placeholder).
step_undetected_py() {
  local venv=$SCRATCH/py-undetected
  [ -x "$venv/bin/python" ] || uv venv -q --python 3.12 "$venv" || { fail py-undetected "uv venv"; return; }
  # selenium-driverless is licensed for non-commercial use only.
  uv pip install -q --python "$venv/bin/python" undetected-chromedriver undetected-playwright undetected-geckodriver-lw \
    selenium-driverless setuptools 2>"$TMPDIR/pyu.err" || { fail py-undetected "$(tail -2 "$TMPDIR/pyu.err")"; return; }
  ok py-undetected "$(uv pip list --python "$venv/bin/python" 2>/dev/null | awk 'NR>2{printf "%s@%s ", $1, $2}')"
}
step_undetected_js() {
  mkdir -p "$SCRATCH/pup-undetected" && cd "$SCRATCH/pup-undetected" || return
  [ -f package.json ] || echo '{"name":"matrix-undetected","private":true,"type":"module"}' >package.json
  bun add puppeteer-real-browser undetected-browser >/dev/null 2>"$TMPDIR/bunu.err" ||
    { fail js-undetected "$(tail -2 "$TMPDIR/bunu.err")"; return; }
  ok js-undetected "$(jq -r '.dependencies | to_entries | map("\(.key)@\(.value)") | join(" ")' package.json)"
}

step_ca() {
  # The test server's CA and certificates, which the main project makes.
  local print; print=$("$FP_ROOT/tools/make_ca.sh" "$SCRATCH/ca" 2>&1) && ok ca "$print" || fail ca "$print"
}

ALL=(ca js pw_browsers cft chrome chrome_beta edge brave vivaldi opera firefox firefox_deb tor mullvad lightpanda geckodriver node deno py undetected_py undetected_js)
[ $# -gt 0 ] && STEPS=("$@") || STEPS=("${ALL[@]}")
echo "# pulled $(date -Iseconds)" >>"$VERSIONS"
for s in "${STEPS[@]}"; do (cd "$SCRATCH" && "step_$s"); done
du -sh "$SCRATCH"
