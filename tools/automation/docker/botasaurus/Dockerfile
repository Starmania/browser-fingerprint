# The botasaurus starter template's setup: its base image, its requirements, and a @browser task that
# opens the test page with the decorator's defaults. root's Chrome trusts the test CA.
FROM chetan1111/botasaurus:latest
RUN python -m pip install -q botasaurus botasaurus-server \
 && apt-get update && apt-get install -y --no-install-recommends libnss3-tools && rm -rf /var/lib/apt/lists/*
COPY ca.pem /tmp/fp-ca.pem
RUN mkdir -p /root/.pki/nssdb && certutil -N --empty-password -d sql:/root/.pki/nssdb \
 && certutil -A -n "browser-fingerprint test CA" -t C,, -i /tmp/fp-ca.pem -d sql:/root/.pki/nssdb
WORKDIR /app
COPY open.py /app/main.py
CMD ["python", "main.py"]
