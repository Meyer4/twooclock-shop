#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must be set}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-30}"

command -v pg_dump >/dev/null 2>&1 || { echo "pg_dump is not installed" >&2; exit 1; }

mkdir -p "$BACKUP_DIR"
target="$BACKUP_DIR/shop-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"

pg_dump --no-owner --no-privileges "$DATABASE_URL" | gzip -9 > "$target.partial"
gzip -t "$target.partial"
mv "$target.partial" "$target"

find "$BACKUP_DIR" -name 'shop-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "Backup written: $target ($(du -h "$target" | cut -f1))"
