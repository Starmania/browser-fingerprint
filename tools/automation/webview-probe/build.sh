#!/usr/bin/env bash
# Builds the WebView probe inside a clone of keiyoushi/runtime, as its :probe project, and prints
# the APK's path.
#   tools/automation/webview-probe/build.sh <runtime clone>
#   (gh repo clone keiyoushi/runtime .automation/ext/keiyoushi-runtime -- --depth 1)
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
RT=$(cd "$1" && pwd)
ln -sfn "$HERE" "$RT/probe"
grep -q '^include(":probe")' "$RT/settings.gradle.kts" || echo 'include(":probe")' >>"$RT/settings.gradle.kts"
(cd "$RT" && ./gradlew -q :probe:assembleDebug)
echo "$RT/probe/build/outputs/apk/debug/probe-debug.apk"
