#!/bin/sh
# Asks for the secrets without showing them and sends them by SSH, never in a command line.
set -eu
to=${1:?usage: set-key.sh root@ADDRESS}
stty -echo
printf 'MaaS key: '; read -r key; echo
printf 'Teacher PIN (6 to 12 digits): '; read -r pin; echo
stty echo
printf 'AI_MODE=maas\nMAAS_API_KEY=%s\nTEACHER_PIN=%s\n' "$key" "$pin" | ssh "$to" '
  set -eu
  umask 077
  grep -vE "^(AI_MODE|MAAS_API_KEY|TEACHER_PIN)=" /etc/hand-lab.env > /etc/hand-lab.env.new || true
  cat >> /etc/hand-lab.env.new
  mv /etc/hand-lab.env.new /etc/hand-lab.env
  systemctl restart hand-lab'
echo "saved"
