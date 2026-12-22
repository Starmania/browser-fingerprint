#!/usr/bin/env bash
# Collects browsers this runner can't start (a phone, another machine) by hand, all at once.
#   BASE=https://<lan name>:8445 CA_PEM=<ca.pem> tools/automation/manual.sh <output dir> <name> ...
# Each name gets its own tagged URL, printed with a QR code when qrencode is installed. Open each one
# in the browser it names (scan it, or paste it into the address bar: both arrive as a typed
# navigation, as a link from another app does); the page sends its results by itself. Each session is
# saved as <output dir>/<name>-session.json as it arrives; TIMEOUT (default 1800) bounds the wait.
# With CLICK=1 the URL carries ?click, and the page waits for a tap on "Verify you are human".
# With OPEN set, "$OPEN <url>" opens each URL, one name at a time. For a rooted Android phone reachable
# over ssh:
#   OPEN="tools/automation/android-open.sh <phone>"
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$1; shift
mkdir -p "$OUT"
: "${BASE:?set BASE to a URL the device can reach}"
for name in "$@"; do
  (
    err=$OUT/$name.err
    python3 "$HERE/launch.py" manual 2>"$err" >"$OUT/$name.sid" &
    while ! grep -q '^open ' "$err" 2>/dev/null; do sleep 0.2; done
    url=$(sed -n 's/^open \(\S*\) .*/\1/p' "$err")
    [ "${CLICK:-}" = 1 ] && url="${url%%\?*}?click&${url#*\?}"
    echo "$name: $url"
    if [ -n "${OPEN:-}" ]; then
      $OPEN "$url" >/dev/null
    elif command -v qrencode >/dev/null; then
      qrencode -t ansiutf8 "$url"
    fi
    wait
    sid=$(tail -1 "$OUT/$name.sid")
    rm -f "$OUT/$name.sid"
    if [[ "$sid" =~ ^[0-9a-f]{32}$ ]]; then
      curl -s ${CA_PEM:+--cacert "$CA_PEM"} "$BASE/api/session/$sid" -o "$OUT/$name-session.json"
      rm -f "$err"
      echo "OK   $name $sid"
    else
      echo "FAIL $name: $(grep -vE '^\s*$' "$err" | tail -2 | tr '\n' ' ')"
    fi
  ) &
  # Opened ones go one at a time, so each page has the foreground to itself.
  if [ -n "${OPEN:-}" ]; then wait; else sleep 0.3; fi
done
wait
