#!/usr/bin/env bash
# Builds the zendriver-docker template two ways, from a clone of cdpdriver/zendriver-docker:
#   fp-zendriver:template  as published (its base image's Chrome, its locked zendriver)
#   fp-zendriver:updated   with the latest Chrome and zendriver, as its README advises for old bases
#   build.sh <zendriver-docker clone> <ca.pem>
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
SRC=$1 CA=$2
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
for variant in template updated; do
  rm -rf "$WORK/src" && cp -r "$SRC" "$WORK/src"
  if [ $variant = updated ]; then
    (cd "$WORK/src" && uv lock -q --upgrade-package zendriver)
  fi
  docker build -q -t "fp-zendriver-base:$variant" "$WORK/src" >/dev/null
  cp "$HERE/Dockerfile" "$HERE/main.py" "$WORK/" && cp "$CA" "$WORK/ca.pem"
  docker build -q -t "fp-zendriver:$variant" --build-arg "BASE=fp-zendriver-base:$variant" \
    --build-arg "UPDATE_CHROME=$([ $variant = updated ] && echo true || echo false)" "$WORK" >/dev/null
  echo "built fp-zendriver:$variant: $(docker run --rm --entrypoint sh "fp-zendriver:$variant" -c \
    'google-chrome-stable --version; /app/.venv/bin/python -c "import zendriver; print(\"zendriver\", zendriver.__version__)"' | tr '\n' ' ')"
done
