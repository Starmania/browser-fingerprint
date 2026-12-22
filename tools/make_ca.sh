#!/usr/bin/env bash
# Makes a local CA and the test server's certificates in a directory, keeping those already there, and
# prints the CA's SHA-256 fingerprint. trust_ca.sh trusts it on this machine; a browser can also
# trust it inside a temporary profile, instead of running with --ignore-certificate-errors.
#   tools/make_ca.sh [directory]        default .automation/ca
#   D=.automation/ca; go run . -cert $D/localhost.chain.pem,$D/fp-check.chain.pem -key $D/localhost.key,$D/fp-check.key
# Each host gets its own certificate: one covering both lets browsers send the cross-site requests
# over the main site's connection, since both hosts reach the same address. The ip certificate is
# for -cross 127.0.0.1:<port>.
set -eu
DIR=${1:-.automation/ca}
mkdir -p "$DIR"
cd "$DIR"
# Name constraints limit the CA to the test hosts, so trusting it system-wide can't let its key
# impersonate any other site. DNS:localhost covers fp-check.localhost too, so a CA made before that
# name was used stays valid.
# Each CA has a name of its own: Firefox refuses, for good, a certificate whose issuer has the name of
# another CA it trusts.
if [ ! -f ca.pem ]; then
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 825 -subj "/CN=browser-fingerprint test CA (localhost only) $(openssl rand -hex 4)" \
    -addext basicConstraints=critical,CA:TRUE -addext keyUsage=critical,keyCertSign,cRLSign \
    -addext "nameConstraints=critical,permitted;DNS:localhost,permitted;IP:127.0.0.1/255.255.255.255,permitted;IP:::1/ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff" \
    -keyout ca.key -out ca.pem 2>/dev/null || { echo "make_ca.sh: openssl could not make the CA" >&2; exit 1; }
fi
for pair in localhost:DNS:localhost fp-check:DNS:fp-check.localhost ip:IP:127.0.0.1; do
  name=${pair%%:*} san=${pair#*:}
  [ -f "$name.chain.pem" ] && continue
  # The IP certificate has no common name: with no DNS name in its SAN, verifiers check a CN
  # against the CA's DNS constraint, and "127.0.0.1" isn't localhost.
  subj="/CN=${san#*:}"
  [ "${san%%:*}" = IP ] && subj="/O=browser-fingerprint test server"
  { openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj "$subj" -keyout "$name.key" -out "$name.csr" 2>/dev/null &&
    printf 'subjectAltName=%s\nextendedKeyUsage=serverAuth\nkeyUsage=critical,digitalSignature\nbasicConstraints=CA:FALSE\n' "$san" >"$name.cnf" &&
    openssl x509 -req -in "$name.csr" -CA ca.pem -CAkey ca.key -CAcreateserial -days 825 -extfile "$name.cnf" -out "$name.pem" 2>/dev/null &&
    cat "$name.pem" ca.pem >"$name.chain.pem" && rm "$name.csr" "$name.cnf"
  } || { echo "make_ca.sh: openssl could not make the $name certificate" >&2; exit 1; }
done
# The single certificate for both hosts that earlier versions made.
rm -f server.pem server.key chain.pem ext.cnf
openssl x509 -in ca.pem -noout -fingerprint -sha256 | cut -d= -f2
