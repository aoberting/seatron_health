#!/usr/bin/env bash
# Prüft die Schutzmaßnahmen am laufenden Server. Endet mit Fehler, wenn etwas fehlt.
set -uo pipefail
[ "$(id -u)" = 0 ] || { echo "Bitte mit sudo ausführen." >&2; exit 2; }
. /etc/seatron/server.conf
cd "$(dirname "$0")/../.." || exit 2
bad=0
check() { local text=$1; shift; if "$@" >/dev/null 2>&1; then echo "ok      $text"; else echo "FEHLER  $text"; bad=1; fi; }
has() { grep -qx "$1" <<<"$2"; }
sshd=$(sshd -T 2>/dev/null)
open=$(ss -Hltn | awk '{print $4}' | grep -vE '^(127\.|\[::1\])' | grep -oE '[0-9]+$' | sort -un | paste -sd' ')

check "Firewall geladen, alles andere gesperrt" bash -c 'nft list chain inet seatron input | grep -q "policy drop"'
check "Firewall startet beim Hochfahren" systemctl is-enabled nftables
check "Von außen erreichbare Dienste nur 22 und 443 (gefunden: $open)" [ "$open" = "22 443" ]
check "SSH ohne Passwort" has "passwordauthentication no" "$sshd"
check "SSH ohne root" has "permitrootlogin no" "$sshd"
check "SSH nur für $ADMIN_USER" has "allowusers $ADMIN_USER" "$sshd"
check "Automatische Sicherheitsupdates" bash -c 'apt-config dump | grep -q "Unattended-Upgrade \"1\""'
check "Ruhezustand abgeschaltet" bash -c '[ "$(systemctl is-enabled sleep.target 2>/dev/null)" = masked ]'
for s in db app; do check "Container $s gesund" bash -c "docker inspect -f '{{.State.Health.Status}}' \$(docker compose ps -q $s) | grep -qx healthy"; done
check "App über HTTPS, Zertifikat gültig" curl -sf --noproxy '*' --resolve "$SERVER_NAME:443:127.0.0.1" --cacert /etc/seatron/ca.crt "https://$SERVER_NAME/api/health"
check "App kommt nicht ins Internet" bash -c '! docker compose exec -T app node -e "require(\"net\").connect(443,\"1.1.1.1\").setTimeout(4000,()=>process.exit(1)).on(\"connect\",()=>process.exit(0)).on(\"error\",()=>process.exit(1))"'
for t in backup restore-test update; do
  check "Zeitplan seatron-$t aktiv" systemctl is-active "seatron-$t.timer"
  check "Letzter Lauf seatron-$t ohne Fehler" bash -c "! systemctl is-failed -q seatron-$t.service"
done
check "Sicherung jünger als 26 Stunden" bash -c '[ -n "$(find /var/backups/seatron -name "diag-*.dump" -mmin -1560)" ]'
if [ -z "${BACKUP_COPY_DIR:-}" ]; then echo "HINWEIS Keine Zweitkopie eingerichtet. Bei einem Plattendefekt sind die Fälle weg."; fi
if ! grep -qx crypt <<<"$(lsblk -rno TYPE)"; then echo "HINWEIS Die Platte ist nicht verschlüsselt."; fi
if [ -e /run/reboot-required ]; then echo "HINWEIS Neustart nötig, damit Updates wirken."; fi
exit $bad
