# Gemeinsames für die Betriebsskripte. DB_EXEC und COMPOSE lassen sich zum Testen überschreiben.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
umask 077
if [ -z "${COMPOSE:-}" ]; then if command -v podman >/dev/null; then COMPOSE="podman compose"; else COMPOSE="docker compose"; fi; fi
DB_EXEC=${DB_EXEC-"$COMPOSE exec -T db"}
db() { $DB_EXEC "$@"; }
BACKUPS=${BACKUPS:-backups}
