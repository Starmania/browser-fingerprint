#!/usr/bin/env bash
# Builds every project's recommended Docker setup (see run_official.sh for how each one is run).
#   SCRATCH=.automation tools/automation/docker/build_official.sh
# Clones it needs (zendriver-docker, SeleniumBase) go to $SCRATCH/ext.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
SCRATCH=$(cd "${SCRATCH:-.automation}" && pwd)
CA=$SCRATCH/ca/ca.pem
EXT=$SCRATCH/ext
mkdir -p "$EXT"
clone() { [ -d "$EXT/${1#*/}" ] || gh repo clone "$1" "$EXT/${1#*/}" -- -q --depth 1; }

clone cdpdriver/zendriver-docker
"$HERE/zendriver/build.sh" "$EXT/zendriver-docker" "$CA"

docker build -q -t fp-playwright "$HERE/playwright" >/dev/null && echo "built fp-playwright"
docker build -q -t fp-puppeteer "$HERE/puppeteer" >/dev/null && echo "built fp-puppeteer"
docker build -q -t fp-selenium "$HERE/selenium" >/dev/null && echo "built fp-selenium"

clone seleniumbase/SeleniumBase
docker build -q -t seleniumbase-official "$EXT/SeleniumBase" >/dev/null && echo "built seleniumbase-official"
for d in seleniumbase botasaurus; do
  cp "$CA" "$HERE/$d/ca.pem"
  docker build -q -t "fp-$d" "$HERE/$d" >/dev/null && echo "built fp-$d"
  rm "$HERE/$d/ca.pem"
done
docker build -q -t fp-uc-image "$HERE/uc-image" >/dev/null && echo "built fp-uc-image"

# Playwright's seccomp profile, for running Chromium with its sandbox as pwuser.
curl -fsSL -o "$EXT/playwright-seccomp.json" \
  "https://raw.githubusercontent.com/microsoft/playwright/v1.65.1/utils/docker/seccomp_profile.json"
