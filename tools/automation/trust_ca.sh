#!/usr/bin/env bash
# Trusts the test CA (pull.sh's "ca" step) on this machine, so the local server's pages open with no
# certificate warning:
#   - the system store (/usr/local/share/ca-certificates), for curl, Go, Python and the rest;
#   - the user's NSS database (~/.pki/nssdb), which Chrome and Chromium read on Linux;
#   - a Firefox enterprise policy (/etc/firefox/policies/policies.json), since Firefox on Linux reads
#     neither of the above. Restart Firefox afterwards.
# sudo asks for the password through zenity. Only a CA limited to the test hosts (X.509 name
# constraints, as pull.sh makes it) is accepted: an unconstrained one trusted system-wide would let
# its key impersonate any site.
#   SCRATCH=.automation tools/automation/trust_ca.sh [ca.pem]
#   tools/automation/trust_ca.sh --remove
set -eu
NAME=browser-fingerprint-test-ca
SYS=/usr/local/share/ca-certificates/$NAME.crt
POLICY=/etc/firefox/policies/policies.json
NSS=sql:$HOME/.pki/nssdb

askpass=$(mktemp "${XDG_RUNTIME_DIR:-$HOME}/askpass.XXXXXX")
trap 'rm -f "$askpass"' EXIT
printf '#!/bin/sh\nexec zenity --password --title="browser-fingerprint: trust the test CA"\n' >"$askpass"
chmod 700 "$askpass"
export SUDO_ASKPASS=$askpass

# Adds or removes the CA in Firefox's policy file, keeping whatever else it holds.
firefox_policy() {
  sudo -A python3 - "$1" "$SYS" "$POLICY" <<'EOF'
import json, os, sys
action, cert, path = sys.argv[1:]
doc = json.load(open(path)) if os.path.exists(path) else {}
certs = doc.setdefault("policies", {}).setdefault("Certificates", {})
installed = [c for c in certs.get("Install", []) if c != cert]
if action == "add":
    installed.append(cert)
certs["Install"] = installed
os.makedirs(os.path.dirname(path), exist_ok=True)
json.dump(doc, open(path, "w"), indent=2)
EOF
}

if [ "${1:-}" = --remove ]; then
  sudo -A rm -f "$SYS"
  sudo -A update-ca-certificates --fresh >/dev/null
  certutil -d "$NSS" -D -n "$NAME" 2>/dev/null || true
  [ -f "$POLICY" ] && firefox_policy remove
  echo "removed $NAME"
  exit 0
fi

CA=${1:-${SCRATCH:-.automation}/ca/ca.pem}
[ -f "$CA" ] || { echo "no CA at $CA: run SCRATCH=... tools/automation/pull.sh ca" >&2; exit 1; }
openssl x509 -in "$CA" -noout -ext nameConstraints 2>/dev/null | grep -q Permitted ||
  { echo "$CA has no name constraints; refusing to trust it system-wide (rerun pull.sh ca)" >&2; exit 1; }

sudo -A install -m 644 "$CA" "$SYS"
sudo -A update-ca-certificates >/dev/null
mkdir -p "$HOME/.pki/nssdb"
[ -f "$HOME/.pki/nssdb/cert9.db" ] || certutil -d "$NSS" -N --empty-password
certutil -d "$NSS" -D -n "$NAME" 2>/dev/null || true
certutil -d "$NSS" -A -t "C,," -n "$NAME" -i "$CA"
firefox_policy add
echo "trusted $(openssl x509 -in "$CA" -noout -subject) ($(openssl x509 -in "$CA" -noout -fingerprint -sha256 | cut -d= -f2))"
echo "restart Chrome and Firefox to pick it up"
