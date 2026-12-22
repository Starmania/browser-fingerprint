#!/usr/bin/env bash
# Runs each client in its project's recommended Docker setup, with the docker run options its
# documentation gives. One change everywhere: --network host, so the browser reaches the test
# server on the host's loopback.
#   SCRATCH=.automation BASE=https://localhost:8443 tools/automation/docker/run_official.sh <output dir> [name ...]
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
SCRATCH=$(cd "${SCRATCH:-.automation}" && pwd)
OUT=$1; shift
export CA_PEM=$SCRATCH/ca/ca.pem
RUN=$HERE/official.sh
GPU_GID=$(stat -c %g /dev/dri/renderD128 2>/dev/null || echo 107)
NET=(--network host)

declare -A SETUP
# cdpdriver/zendriver-docker: headless Sway with the host GPU, as its docker-compose.yml runs it.
ZEN=(--device /dev/dri --security-opt seccomp=unconfined -e RENDER_GROUP_GID="$GPU_GID" -e SWAY_RESOLUTION=1920x1080)
SETUP[zendriver-docker-template]="${ZEN[*]} -- fp-zendriver:template"
SETUP[zendriver-docker-updated]="${ZEN[*]} -- fp-zendriver:updated"
# Playwright's image: as root (its default; no Chromium sandbox), or as pwuser with its seccomp profile.
SETUP[pw-docker-root-chromium]="--init --ipc=host -e FP_BROWSER=chromium -- fp-playwright"
SETUP[pw-docker-root-firefox]="--init --ipc=host -e FP_BROWSER=firefox -- fp-playwright"
SETUP[pw-docker-root-webkit]="--init --ipc=host -e FP_BROWSER=webkit -- fp-playwright"
SETUP[pw-docker-pwuser-chromium]="--init --ipc=host --user pwuser --security-opt seccomp=$SCRATCH/ext/playwright-seccomp.json -e FP_BROWSER=chromium -- fp-playwright"
# Puppeteer's image: SYS_ADMIN so Chrome keeps its sandbox.
SETUP[puppeteer-docker]="--init --cap-add=SYS_ADMIN -- fp-puppeteer"
# Selenium's standalone image.
SETUP[selenium-docker]="--shm-size 2g -- fp-selenium"
# SeleniumBase's Dockerfile, botasaurus's starter template, undetected-chromedriver's Hub image.
SETUP[seleniumbase-docker]="-- fp-seleniumbase"
SETUP[botasaurus-docker]="-- fp-botasaurus"
SETUP[uc-docker-image]="-- fp-uc-image"

ORDER=(zendriver-docker-template zendriver-docker-updated pw-docker-root-chromium pw-docker-root-firefox
  pw-docker-root-webkit pw-docker-pwuser-chromium puppeteer-docker selenium-docker seleniumbase-docker
  botasaurus-docker uc-docker-image)
[ $# -gt 0 ] && ORDER=("$@")
for name in "${ORDER[@]}"; do
  # shellcheck disable=SC2086 # the options are split on purpose
  "$RUN" "$name" "$OUT" "${NET[@]}" ${SETUP[$name]}
done
