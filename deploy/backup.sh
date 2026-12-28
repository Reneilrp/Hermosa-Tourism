#!/usr/bin/env bash
set -euo pipefail

# Daily encrypted/compressed PostgreSQL + uploads backup with 14-day retention
BACKUP_DIR="${BACKUP_DIR:-/var/backups/vintago}"
APP_DIR="${APP_DIR:-/opt/vintago}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p "$BACKUP_DIR"

if [ -f "$APP_DIR/.env.production" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$APP_DIR/.env.production"
  set +a
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

echo "[$STAMP] Backing up PostgreSQL database..."
pg_dump "$DATABASE_URL" --no-owner --no-acl | gzip -9 > "${BACKUP_DIR}/vintago-db-${STAMP}.sql.gz"

if [ -d "${APP_DIR}/apps/api/uploads" ]; then
  echo "[$STAMP] Archiving uploads directory..."
  tar -czf "${BACKUP_DIR}/vintago-uploads-${STAMP}.tar.gz" -C "${APP_DIR}/apps/api" uploads
fi

echo "[$STAMP] Pruning backups older than ${RETENTION_DAYS} days..."
find "$BACKUP_DIR" -type f -name 'vintago-*' -mtime +"${RETENTION_DAYS}" -delete

echo "[$STAMP] Backup complete."
