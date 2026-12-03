#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
: "${DATABASE_URL:?Set DATABASE_URL before running the database backup}"
backup_dir="${LOOKUPDRONE_BACKUP_DIR:-$project_dir/backups/database}"
retention_days="${LOOKUPDRONE_BACKUP_RETENTION_DAYS:-30}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="$backup_dir/lookupdrone-$stamp.dump"
temporary="$output.partial"

case "$retention_days" in
  ''|*[!0-9]*) echo "LOOKUPDRONE_BACKUP_RETENTION_DAYS must be a whole number." >&2; exit 2 ;;
esac

umask 077
mkdir -p "$backup_dir"
trap 'rm -f -- "$temporary"' EXIT
pg_dump --format=custom --no-owner --no-privileges --file "$temporary" "$DATABASE_URL"
mv -- "$temporary" "$output"
find "$backup_dir" -maxdepth 1 -type f -name 'lookupdrone-*.dump' -mtime "+$retention_days" -delete
printf 'Database backup written: %s\n' "$output"
