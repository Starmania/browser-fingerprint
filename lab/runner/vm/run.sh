#!/usr/bin/env bash
# Runs the matrix inside the guest made by create.sh: installs the AppArmor rule that gives the
# browsers their sandbox (the guest is Ubuntu too), starts the test server in the guest, and runs
# run_all.sh there. The repository and its .automation are the host's, shared at the same path.
#   lab/runner/vm/run.sh <guest address> <output dir> [target ...]
# Results land in <output dir> on the shared filesystem; <output dir>.done appears when finished.
set -eu
GUEST=$1 OUT=$2; shift 2
REPO=$(cd "$(dirname "$0")/../../.." && pwd)
TARGETS=$(printf '%q ' "$@")
ssh -o BatchMode=yes "$GUEST" bash -s <<EOF
set -eu
cd "$REPO"
sed "s|@MATRIX@|$REPO/.automation|; s|@HOME@|\$HOME|" lab/runner/apparmor-fp-matrix | sudo tee /etc/apparmor.d/fp-matrix >/dev/null
sudo apparmor_parser -r /etc/apparmor.d/fp-matrix
pkill -x fp || true
setsid nohup .automation/bin/fp -addr 127.0.0.1:8444 -primary localhost:8444 -cross fp-check.localhost:8444 -checks lab/vendors \
  -cert .automation/ca/localhost.chain.pem,.automation/ca/fp-check.chain.pem \
  -key .automation/ca/localhost.key,.automation/ca/fp-check.key >/tmp/fp-server.log 2>&1 </dev/null &
sleep 1
rm -f "$OUT.done"
setsid nohup bash -c 'export PATH=\$HOME/.bun/bin:\$HOME/.local/bin:\$PATH; SCRATCH=.automation BASE=https://localhost:8444 \
  lab/runner/run_all.sh "$OUT" $TARGETS > "$OUT.log" 2>&1; touch "$OUT.done"' >/dev/null 2>&1 </dev/null &
echo started
EOF
