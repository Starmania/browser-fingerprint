# On top of the image built from SeleniumBase's own Dockerfile: root's Chrome trusts the test CA, and a
# script opens the test page in UC mode with SeleniumBase's defaults (on Linux, UC mode starts its own
# Xvfb unless told otherwise).
ARG BASE=seleniumbase-official
FROM ${BASE}
RUN apt-get update && apt-get install -y --no-install-recommends libnss3-tools && rm -rf /var/lib/apt/lists/*
COPY ca.pem /tmp/fp-ca.pem
RUN mkdir -p /root/.pki/nssdb && certutil -N --empty-password -d sql:/root/.pki/nssdb \
 && certutil -A -n "browser-fingerprint test CA" -t C,, -i /tmp/fp-ca.pem -d sql:/root/.pki/nssdb
COPY open.py /fp/open.py
CMD ["python3", "/fp/open.py"]
