#!/usr/bin/env bash
# Runs one client in a project's own recommended Docker setup and saves its session.
#   official.sh <name> <output dir> <docker run options ...> -- <image> [command ...]
# The container gets the test URL in FP_URL (tagged with a fresh ?run=), the runner waits until the
# server has the visit's results and its final request, saves the session as
# <output dir>/<name>-session.json, and removes the container. Use --network host so the browser
# reaches the test server on the host's loopback.
set -u
NAME=$1 OUT=$2; shift 2
OPTS=()
while [ $# -gt 0 ] && [ "$1" != "--" ]; do OPTS+=("$1"); shift; done
shift
BASE=${BASE:-https://localhost:8443}
CA=${CA_PEM:-.automation/ca/ca.pem}
TIMEOUT=${TIMEOUT:-120}
mkdir -p "$OUT"
run=$(openssl rand -hex 16)
container=fp-$NAME-${run:0:8}
docker run -d --name "$container" "${OPTS[@]}" -e FP_URL="$BASE/?auto&run=$run" "$@" >/dev/null || { echo "FAIL $NAME: docker run"; exit 1; }
end=$((SECONDS + TIMEOUT)) sid= sent_at=
while [ $SECONDS -lt $end ]; do
  got=$(curl -s --cacert "$CA" "$BASE/api/run/$run")
  if [ "$(jq -r '.sent // false' <<<"$got" 2>/dev/null)" = true ]; then
    sid=$(jq -r .id <<<"$got"); sent_at=${sent_at:-$SECONDS}
    # Wait for the final form request, as launch.py does, for up to 15 seconds after sending.
    [ "$(jq -r .done <<<"$got")" = true ] || [ $((SECONDS - sent_at)) -gt 15 ] && break
  fi
  [ "$(docker inspect -f '{{.State.Running}}' "$container" 2>/dev/null)" = true ] || break
  sleep 1
done
if [ -n "$sid" ]; then
  curl -s --cacert "$CA" "$BASE/api/session/$sid" -o "$OUT/$NAME-session.json"
  echo "OK   $NAME $sid"
else
  docker logs "$container" >"$OUT/$NAME.err" 2>&1
  echo "FAIL $NAME: $(grep -vE '^\s*$' "$OUT/$NAME.err" | tail -2 | cut -c1-250 | tr '\n' ' ')"
fi
docker rm -f "$container" >/dev/null 2>&1
