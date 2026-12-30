#!/usr/bin/env bash
# Richtet Ubuntu Server 26.04 als abgesicherten Heimserver für die App ein. Kann gefahrlos erneut laufen.
set -euo pipefail
stop() { echo "Abbruch: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || stop "Bitte mit sudo ausführen."
. /etc/os-release
[ "$ID $VERSION_ID" = "ubuntu 26.04" ] || stop "Gedacht für Ubuntu Server 26.04, gefunden: $PRETTY_NAME."
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd); CONF=/etc/seatron/server.conf

if [ ! -e "$CONF" ]; then
  install -D -m 600 "$HERE/server.conf.example" "$CONF"
  [ -z "${SUDO_USER:-}" ] || sed -i "s/^ADMIN_USER=$/ADMIN_USER=$SUDO_USER/" "$CONF"
  echo "Bitte $CONF prüfen, danach dieses Skript noch einmal starten."; exit 0
fi
. "$CONF"

# Alles prüfen, bevor etwas geändert wird.
[[ ${ADMIN_USER:-} =~ ^[a-z_][a-z0-9_-]*$ ]] && [ "$ADMIN_USER" != root ] || stop "ADMIN_USER fehlt oder ist ungültig."
[[ ${SERVER_NAME:-} =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9-]+)+$ ]] || stop "SERVER_NAME ist ungültig."
[[ ${LAN:-} =~ ^(10|172|192)(\.[0-9]{1,3}){3}/(1[6-9]|2[0-9])$ ]] || stop "LAN muss ein privates Netz sein, zum Beispiel 192.168.178.0/24."
if [ -n "${BACKUP_COPY_DIR:-}${AGE_RECIPIENT:-}" ]; then
  [ -d "${BACKUP_COPY_DIR:-/fehlt}" ] && [[ ${AGE_RECIPIENT:-} == age1* ]] || stop "BACKUP_COPY_DIR und AGE_RECIPIENT gehören zusammen, der Ordner muss vorhanden sein."
fi
home=$(getent passwd "$ADMIN_USER" | cut -d: -f6); [ -n "$home" ] || stop "Den Benutzer $ADMIN_USER gibt es nicht."
# Ohne Schlüssel würde die SSH-Absicherung aussperren.
grep -qE '^(ssh-ed25519|ssh-rsa|ecdsa-|sk-)' "$home/.ssh/authorized_keys" 2>/dev/null || stop "In $home/.ssh/authorized_keys steht kein SSH-Schlüssel. Zuerst vom eigenen Rechner: ssh-copy-id $ADMIN_USER@<IP>"

fill() { sed -e "s|@LAN@|$LAN|g" -e "s|@ADMIN_USER@|$ADMIN_USER|g" -e "s|@ROOT@|$ROOT|g" "$1" | install -D -m 644 /dev/stdin "$2"; }
step() { echo; echo "== $*"; }

step "Pakete"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get -y -q upgrade
apt-get -y -q install openssh-server nftables unattended-upgrades docker.io docker-compose-v2 docker-buildx age curl openssl

step "Updates, Rechnername, kein Ruhezustand"
fill "$HERE/unattended-upgrades.conf" /etc/apt/apt.conf.d/60seatron
hostnamectl set-hostname "${SERVER_NAME%%.*}"
systemctl mask -q sleep.target suspend.target hibernate.target hybrid-sleep.target
# Der Rechner kann ein Notebook sein: Deckel zu heißt weiterlaufen.
printf '[Login]\nHandleLidSwitch=ignore\nHandleLidSwitchExternalPower=ignore\n' | install -D -m 644 /dev/stdin /etc/systemd/logind.conf.d/seatron.conf
fill "$HERE/sysctl.conf" /etc/sysctl.d/60-seatron.conf
sysctl -q --system

step "SSH"
fill "$HERE/sshd.conf" /etc/ssh/sshd_config.d/00-seatron.conf
mkdir -p /run/sshd
sshd -t || { rm /etc/ssh/sshd_config.d/00-seatron.conf; stop "SSH-Konfiguration ungültig, zurückgenommen."; }
systemctl try-reload-or-restart ssh.service

step "Firewall"
if command -v ufw >/dev/null; then ufw disable >/dev/null; fi
fill "$HERE/nftables.conf" /etc/nftables.conf
nft -c -f /etc/nftables.conf
systemctl enable -q nftables
systemctl reload-or-restart nftables

step "Docker"
if ! cmp -s "$HERE/docker-daemon.json" /etc/docker/daemon.json; then
  [ ! -e /etc/docker/daemon.json ] || cp /etc/docker/daemon.json /etc/docker/daemon.json.vorher
  fill "$HERE/docker-daemon.json" /etc/docker/daemon.json
  systemctl restart docker
fi
systemctl enable -q --now docker

step "App"
cd "$ROOT"
COMPOSE="docker compose" ops/setup.sh
sed -i '/^SERVER_NAME=/d' .env
echo "SERVER_NAME=$SERVER_NAME" >> .env
grep -q '^COMPOSE_FILE=' .env || echo "COMPOSE_FILE=compose.yaml:ops/server/compose.server.yaml" >> .env
docker compose up -d --build --wait --wait-timeout 300

step "Zertifikat"
for _ in $(seq 30); do docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt /etc/seatron/ca.crt 2>/dev/null && break; sleep 1; done
[ -s /etc/seatron/ca.crt ] || stop "Caddy hat kein Zertifikat angelegt. Siehe: docker compose logs caddy"
install -m 644 -o "$ADMIN_USER" /etc/seatron/ca.crt "$home/seatron-ca.crt"

step "Zeitpläne"
install -d -m 700 /var/backups/seatron
for u in "$HERE"/systemd/*; do fill "$u" "/etc/systemd/system/$(basename "$u")"; done
systemctl daemon-reload
systemctl enable -q --now seatron-backup.timer seatron-restore-test.timer seatron-update.timer
systemctl start seatron-backup.service

step "Prüfung"
"$HERE/check.sh"
echo; echo "Fertig: https://$SERVER_NAME"
echo "Fingerabdruck des Zertifikats: $(openssl x509 -in /etc/seatron/ca.crt -noout -fingerprint -sha256 | cut -d= -f2)"
