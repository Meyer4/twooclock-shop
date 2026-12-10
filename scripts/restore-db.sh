#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must be set}"
backup="${1:?Usage: restore-db.sh <backup-file.sql.gz>}"
[ -f "$backup" ] || { echo "No such file: $backup" >&2; exit 1; }
command -v psql >/dev/null 2>&1 || { echo "psql is not installed" >&2; exit 1; }

echo "This replaces the data in the database named by DATABASE_URL with $backup."
read -r -p "Type RESTORE to continue: " answer
[ "$answer" = "RESTORE" ] || { echo "Cancelled."; exit 1; }

gzip -dc "$backup" | psql --single-transaction --set ON_ERROR_STOP=on "$DATABASE_URL"
echo "Restore finished."
