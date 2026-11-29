# On top of the image built from cdpdriver/zendriver-docker's own Dockerfile: the browser user trusts
# the test CA (as it would trust a real site's certificate), and the app opens the test page.
# UPDATE_CHROME=true upgrades Chrome, as the template's README advises when the base image is old.
ARG BASE
FROM ${BASE}
USER root
ARG UPDATE_CHROME=false
# Google has rotated the key that signs its apt repository since the base image was built, so apt
# refuses that repository until the current key replaces the old one.
RUN curl -fsSL https://dl.google.com/linux/linux_signing_key.pub -o /etc/apt/trusted.gpg.d/google-chrome.asc \
 && rm -f /etc/apt/trusted.gpg.d/google-chrome.gpg \
 && apt-get update \
 && if [ "$UPDATE_CHROME" = true ]; then apt-get install -y --only-upgrade google-chrome-stable; fi \
 && apt-get install -y --no-install-recommends libnss3-tools \
 && rm -rf /var/lib/apt/lists/*
COPY ca.pem /tmp/fp-ca.pem
RUN su "$DOCKER_USER" -c 'mkdir -p ~/.pki/nssdb && certutil -N --empty-password -d sql:$HOME/.pki/nssdb \
      && certutil -A -n "browser-fingerprint test CA" -t C,, -i /tmp/fp-ca.pem -d sql:$HOME/.pki/nssdb'
COPY --chown=1000:1000 main.py /app/app/main.py
