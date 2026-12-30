#!/bin/sh
# Sends the committed code to the server and restarts it. Usage: deploy.sh root@ADDRESS
set -eu
to=${1:?usage: deploy.sh root@ADDRESS}
cd "$(dirname "$0")/../../../.."
git archive --format=tar HEAD | ssh "$to" '
  set -eu
  new=/opt/hand-lab.new
  rm -rf "$new" && mkdir -p "$new" && tar -xf - -C "$new"
  cd "$new" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund
  rm -rf /opt/hand-lab.old
  [ -d /opt/hand-lab ] && mv /opt/hand-lab /opt/hand-lab.old
  mv "$new" /opt/hand-lab
  systemctl restart hand-lab
  sleep 2
  curl -fsS http://127.0.0.1:8080/api/health
'
echo
