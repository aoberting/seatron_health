#!/usr/bin/env bash
# Sichert täglich nach /var/backups/seatron, behält 14 Tage und legt auf Wunsch eine verschlüsselte Kopie ab.
set -euo pipefail
. /etc/seatron/server.conf
export COMPOSE="docker compose" BACKUPS=/var/backups/seatron
umask 077
file=$("$(dirname "$0")/../backup.sh")
if [ -n "${BACKUP_COPY_DIR:-}" ]; then
  # Ohne eingehängte Platte würde die Kopie unbemerkt auf der Systemplatte landen.
  [ "$(findmnt -T "$BACKUP_COPY_DIR" -no TARGET)" != / ] || { echo "$BACKUP_COPY_DIR ist nicht eingehängt." >&2; exit 1; }
  copy="$BACKUP_COPY_DIR/$(basename "$file").age"
  age -r "$AGE_RECIPIENT" -o "$copy.part" "$file"
  mv "$copy.part" "$copy"
  find "$BACKUP_COPY_DIR" -maxdepth 1 -name 'diag-*.dump.age' -mtime +60 -delete
fi
find "$BACKUPS" -maxdepth 1 -name 'diag-*.dump' -mtime +14 -delete
echo "Gesichert: $file"
