#!/usr/bin/env bash
# Opens a URL in a browser on a rooted Android phone reachable over ssh (Termux with su), for
# manual.sh: OPEN="tools/automation/android-open.sh <phone>"
#   HOW=intent (default)  an ACTION_VIEW intent, as a link opened from another app arrives
#   HOW=typed             types the URL into the address bar of the open tab and presses Enter
#                         (taps at OMNIBOX, "x y" in screen pixels, default the top bar of Chrome)
#                         Chrome only: Firefox's inline autocomplete mangles the URL as it is
#                         typed, so open it there by hand with manual.sh and no OPEN.
#   HOW=webview           opens it in webview-probe's WebView, MODE=fg (an Activity on screen) or bg
#                         (detached, in a foreground service), PATCH=true to apply keiyoushi/runtime's
#                         requested-with patch first, SPOOF=mihon|kei|mihon-fixed|kei-fixed with UA to
#                         disguise it as those projects do (webview-probe's Spoof.kt)
# PKG picks the browser (default com.android.chrome). Nothing attaches to the browser either way.
set -eu
PHONE=$1 URL=$2
PKG=${PKG:-com.android.chrome}
case $URL in *\'*|*\"*|*\ *) echo "refusing a URL with quotes or spaces" >&2; exit 2 ;; esac
case ${HOW:-intent} in
  intent)
    ssh -o BatchMode=yes "$PHONE" "su -c \"am start -a android.intent.action.VIEW -p $PKG -d '$URL'\"" ;;
  typed)
    ssh -o BatchMode=yes "$PHONE" "su -c \"monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1;
      sleep 2; input tap ${OMNIBOX:-440 220}; sleep 1; input keycombination KEYCODE_CTRL_LEFT KEYCODE_A;
      input keyevent KEYCODE_DEL; input text '$URL'; sleep 1; input keyevent KEYCODE_ENTER\"" ;;
  webview)
    ssh -o BatchMode=yes "$PHONE" "su -c \"am start -n fp.webviewprobe/.ProbeActivity -d '$URL' --es mode ${MODE:-fg} --ez patch ${PATCH:-false}${SPOOF:+ --es spoof $SPOOF}${UA:+ --es ua64 $(printf %s "$UA" | base64 -w0)}\"" ;;
  *) echo "HOW is intent, typed or webview" >&2; exit 2 ;;
esac
