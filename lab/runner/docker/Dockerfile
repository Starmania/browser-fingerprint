# A typical scraping container: Ubuntu with what browsers need to run, installed the way most images
# do it (Playwright's install-deps), plus what the matrix harness uses. The browsers, frameworks and
# Python environments are not in the image: run.sh mounts the host's pulled .automation directory
# at the same path, so the matrix runs the same binaries as on the host.
FROM ubuntu:26.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl nodejs npm python3 xvfb xauth openbox \
      libnss3-tools imagemagick jq procps dbus dbus-x11 \
 && npx -y playwright@1.65.1 install-deps chromium firefox webkit \
 && rm -rf /var/lib/apt/lists/* /root/.npm
