#!/usr/bin/env bash
# Spielt eine Sicherung in eine eigene Probedatenbank ein und zeigt die Zeilenzahlen. Die echten Daten bleiben unberührt.
. "$(dirname "$0")/lib.sh"
file=${1:-$(ls -1 "$BACKUPS"/diag-*.dump 2>/dev/null | tail -1)}
[ -n "$file" ] && [ -f "$file" ] || { echo "Keine Sicherung gefunden." >&2; exit 1; }
probe="restore_probe_$$"
trap 'db dropdb -U diag --if-exists "$probe" >/dev/null' EXIT
db createdb -U diag "$probe"
db pg_restore -U diag -d "$probe" --exit-on-error < "$file"
for t in users cases schema_migrations; do echo "$t: $(db psql -U diag -d "$probe" -Atc "SELECT count(*) FROM $t" </dev/null)"; done
echo "Wiederherstellung geprüft: $file"
