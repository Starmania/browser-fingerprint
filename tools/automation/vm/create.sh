#!/usr/bin/env bash
# Creates a KVM guest for the matrix, the way a scraper on a cloud VM looks: Ubuntu 26.04's cloud
# image (server, no GPU), Xvfb and openbox, and the libraries browsers need, installed as for the
# Docker image (Playwright's install-deps). The caller's home is shared into the guest over virtiofs
# at the same path, for a user with the same name and uid, so the pulled browsers and environments
# run unchanged; the test server runs inside the guest too.
#   SCRATCH=.automation tools/automation/vm/create.sh [name]
# Needs libvirt (qemu:///system), virt-install, cloud-image-utils, virtiofsd, and sudo: the guest's
# disks go to libvirt's image directory, which the hypervisor's user can read (a home usually isn't).
# SUDO overrides the sudo command (for example "sudo -A" with an askpass helper).
set -eu
NAME=${1:-fp-matrix-vm}
SCRATCH=$(cd "${SCRATCH:-.automation}" && pwd)
DIR=$SCRATCH/vm
DISKS=${DISKS:-/var/lib/libvirt/images}
mkdir -p "$DIR"
IMAGE=$DIR/ubuntu-26.04-cloud.img
[ -f "$IMAGE" ] || curl -fsSL -o "$IMAGE" https://cloud-images.ubuntu.com/releases/26.04/release/ubuntu-26.04-server-cloudimg-amd64.img
${SUDO:-sudo} install -m 644 "$IMAGE" "$DISKS/ubuntu-26.04-cloud.img"
${SUDO:-sudo} qemu-img create -q -f qcow2 -F qcow2 -b "$DISKS/ubuntu-26.04-cloud.img" "$DISKS/$NAME.qcow2" 40G
KEY=$(cat "$HOME"/.ssh/id_ed25519.pub)
cat >"$DIR/$NAME-user-data" <<EOF
#cloud-config
hostname: $NAME
users:
  - name: $USER
    uid: "$(id -u)"
    shell: /bin/bash
    sudo: ALL=(ALL) NOPASSWD:ALL
    no_create_home: true
# The shared home is mounted over the user's home, so the login key lives outside it.
write_files:
  - path: /etc/ssh/authorized_keys/$USER
    content: "$KEY"
    permissions: "0644"
  - path: /etc/ssh/sshd_config.d/10-fp-keys.conf
    content: "AuthorizedKeysFile /etc/ssh/authorized_keys/%u .ssh/authorized_keys\n"
package_update: true
packages: [xvfb, xauth, openbox, libnss3-tools, imagemagick, jq, curl, python3, dbus-x11, nodejs, npm]
mounts:
  - [home, $HOME, virtiofs, "defaults,nofail", "0", "0"]
runcmd:
  - [systemctl, restart, ssh]
  - [mkdir, -p, $HOME]
  - [mount, -a]
  - [sh, -c, "npx -y playwright@1.65.1 install-deps chromium firefox webkit > /var/log/fp-install-deps.log 2>&1"]
  - [touch, /var/lib/fp-ready]
EOF
cloud-localds "$DIR/$NAME-seed.iso" "$DIR/$NAME-user-data"
${SUDO:-sudo} install -m 644 "$DIR/$NAME-seed.iso" "$DISKS/$NAME-seed.iso"
virt-install --connect qemu:///system --name "$NAME" --import --noautoconsole \
  --memory 8192 --vcpus 6 --cpu host-passthrough --osinfo detect=on,require=off \
  --disk "$DISKS/$NAME.qcow2" --disk "$DISKS/$NAME-seed.iso,device=cdrom" \
  --memorybacking source.type=memfd,access.mode=shared \
  --filesystem "source.dir=$HOME,target.dir=home,driver.type=virtiofs" \
  --network network=default --graphics none
echo "created $NAME; it is ready when /var/lib/fp-ready exists in the guest"
