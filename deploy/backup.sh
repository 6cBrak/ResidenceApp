#!/bin/bash
set -e

APP_DIR="/opt/residence"
BACKUP_DIR="/opt/residence/backups"
KEEP_DAYS=30
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/residence_$DATE.sql.gz"
LOG_FILE="$BACKUP_DIR/backup.log"

DB_PASSWORD=$(grep '^DB_PASSWORD=' "$APP_DIR/.env" | cut -d '=' -f2)
DB_NAME=$(grep '^DB_NAME=' "$APP_DIR/.env" | cut -d '=' -f2)

if [ -z "$DB_PASSWORD" ] || [ -z "$DB_NAME" ]; then
    echo "[$(date)] ERREUR : impossible de lire DB_PASSWORD ou DB_NAME depuis .env" >> "$LOG_FILE"
    exit 1
fi

mkdir -p "$BACKUP_DIR"

cd "$APP_DIR"

if docker compose exec -T db mysqldump \
    -u root \
    -p"$DB_PASSWORD" \
    --single-transaction \
    --routines \
    --triggers \
    "$DB_NAME" | gzip > "$BACKUP_FILE"; then

    SIZE=$(du -sh "$BACKUP_FILE" | cut -f1)
    echo "[$(date)] OK  : $BACKUP_FILE ($SIZE)" >> "$LOG_FILE"
else
    echo "[$(date)] ERREUR : mysqldump a échoué" >> "$LOG_FILE"
    rm -f "$BACKUP_FILE"
    exit 1
fi

DELETED=$(find "$BACKUP_DIR" -name "residence_*.sql.gz" -mtime +$KEEP_DAYS -print -delete | wc -l)
if [ "$DELETED" -gt 0 ]; then
    echo "[$(date)] Nettoyage : $DELETED fichier(s) supprimé(s) (> $KEEP_DAYS jours)" >> "$LOG_FILE"
fi
