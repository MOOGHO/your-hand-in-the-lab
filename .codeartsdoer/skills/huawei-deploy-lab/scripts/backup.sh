#!/bin/sh
# Copies the database from the server to the OBS bucket. Needs obsutil, already configured on this PC.
set -eu
to=${1:?usage: backup.sh root@ADDRESS bucket}
bucket=${2:?usage: backup.sh root@ADDRESS bucket}
name=lab-$(date -u +%Y%m%dT%H%M%SZ).db
ssh "$to" "node -e \"const { DatabaseSync } = require('node:sqlite'); new DatabaseSync('/var/lib/hand-lab/lab.db').exec(\\\"VACUUM INTO '/tmp/$name'\\\")\" && cat /tmp/$name && rm /tmp/$name" > "$name"
obsutil cp "$name" "obs://$bucket/$name"
rm "$name"
