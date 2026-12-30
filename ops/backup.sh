#!/usr/bin/env bash
# Sichert die Datenbank nach backups/. Die Dateien enthalten Fälle und Konten und gehören nicht ins Repository.
. "$(dirname "$0")/lib.sh"
mkdir -p "$BACKUPS"
file="$BACKUPS/diag-$(date +%Y%m%d-%H%M%S).dump"
trap 'rm -f "$file.part"' EXIT
db pg_dump -U diag -d diag -Fc > "$file.part"
[ -s "$file.part" ] || { echo "Die Sicherung ist leer." >&2; exit 1; }
mv "$file.part" "$file"
echo "$file"
