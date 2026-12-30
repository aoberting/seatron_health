#!/usr/bin/env bash
# Baut die App mit aktuellen Grundabbildern neu. Startet sie nicht sauber, läuft das vorige App-Abbild weiter.
set -euo pipefail
cd "$(dirname "$0")/../.."
image=antriebsdiagnose-app
ops/server/backup.sh
docker image inspect "$image:latest" >/dev/null 2>&1 && docker tag "$image:latest" "$image:previous"
docker compose pull -q db caddy
docker compose build -q --pull app
if ! docker compose up -d --wait --wait-timeout 180; then
  echo "Neuer Stand startet nicht, zurück zum vorigen App-Abbild." >&2
  docker tag "$image:previous" "$image:latest"
  docker compose up -d --wait --wait-timeout 180
  exit 1
fi
docker image prune -f >/dev/null
echo "Aktualisiert."
