#!/usr/bin/env bash
# Runs matrix targets inside the Docker image next to this script, against the test server on the
# host (host networking, so the browsers reach it on loopback).
#   tools/automation/docker/run.sh <output dir> [target ...]
# The container runs as the calling user, with the user's home mounted at the same path, so the
# pulled browsers, Python environments and caches under it work unchanged. The browser sandbox is
# off (SANDBOX=0): a container gets neither the host's AppArmor rule nor user namespaces, and
# --no-sandbox is what Chrome normally runs with in Docker.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../../.." && pwd)
OUT=$1; shift
IMAGE=${IMAGE:-fp-matrix:ubuntu-26.04}
docker build -q -t "$IMAGE" "$HERE" >/dev/null
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd)
exec docker run --rm --init --network host --user "$(id -u):$(id -g)" --shm-size 2g \
  -e HOME="$HOME" -e PATH="$HOME/.bun/bin:$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin" \
  -e SCRATCH="$REPO/.automation" -e BASE="${BASE:-https://localhost:8443}" -e SANDBOX=0 \
  -e SHOTS="${SHOTS:-}" -e TIMEOUT="${TIMEOUT:-90}" \
  -v "$HOME:$HOME" -v /etc/passwd:/etc/passwd:ro -v /etc/group:/etc/group:ro -w "$REPO" "$IMAGE" \
  dbus-run-session -- tools/automation/run_all.sh "$OUT" "$@"
