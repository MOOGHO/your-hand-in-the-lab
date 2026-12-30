#!/bin/sh
# Connects the server to RDS and Redis after "terraform apply" with managed_data=true. The addresses go by SSH only.
set -eu
to=${1:?usage: set-data.sh root@ADDRESS}
cd "$(dirname "$0")/../../../../infra"
settings=$(terraform output -raw data_settings)
[ -n "$settings" ] || { echo "managed_data is not on" >&2; exit 1; }
printf '%s\n' "$settings" | ssh "$to" '
  set -eu
  umask 077
  grep -vE "^(DATABASE_URL|REDIS_URL)=" /etc/hand-lab.env > /etc/hand-lab.env.new || true
  cat >> /etc/hand-lab.env.new
  mv /etc/hand-lab.env.new /etc/hand-lab.env
  systemctl restart hand-lab
  sleep 3
  curl -fsS http://127.0.0.1:8080/api/health'
echo
