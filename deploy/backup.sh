#!/bin/bash
set -e

APP_DIR="/opt/residence"
BACKUP_DIR="/opt/residence/backups"
KEEP_DAYS=30
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/residence_$DATE.sql.gz"
LOG_FILE="$BACKUP_DIR/backup.log"

MAIL_TO="esoftcommunication.net@gmail.com"
MAIL_FROM="alerte@esoftplus-bf.com"

DB_PASSWORD=$(grep '^DB_PASSWORD=' "$APP_DIR/.env" | cut -d '=' -f2)
DB_NAME=$(grep '^DB_NAME=' "$APP_DIR/.env" | cut -d '=' -f2)

send_mail() {
    local subject="$1"
    local body="$2"
    printf "Subject: %s\nFrom: %s\nTo: %s\n\n%s\n" \
        "$subject" "$MAIL_FROM" "$MAIL_TO" "$body" | \
        msmtp --account=esoftplus "$MAIL_TO" 2>>"$LOG_FILE" || true
}

if [ -z "$DB_PASSWORD" ] || [ -z "$DB_NAME" ]; then
    MSG="[$(date)] ERREUR : impossible de lire DB_PASSWORD ou DB_NAME depuis .env"
    echo "$MSG" >> "$LOG_FILE"
    send_mail "[ResidenceApp] Backup ECHOUE" "$MSG"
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
    MSG="[$(date)] OK  : $BACKUP_FILE ($SIZE)"
    echo "$MSG" >> "$LOG_FILE"

    BODY="Backup quotidien effectue avec succes.

Fichier : $BACKUP_FILE
Taille  : $SIZE
Date    : $(date)

Ce message est envoye automatiquement."
    send_mail "[ResidenceApp] Backup reussi - $(date +%d/%m/%Y)" "$BODY"

else
    MSG="[$(date)] ERREUR : mysqldump a echoue"
    echo "$MSG" >> "$LOG_FILE"
    rm -f "$BACKUP_FILE"

    BODY="Le backup quotidien a echoue.

Date : $(date)

Verifiez le log sur le serveur : $LOG_FILE"
    send_mail "[ResidenceApp] ERREUR Backup - $(date +%d/%m/%Y)" "$BODY"
    exit 1
fi

DELETED=$(find "$BACKUP_DIR" -name "residence_*.sql.gz" -mtime +$KEEP_DAYS -print -delete | wc -l)
if [ "$DELETED" -gt 0 ]; then
    echo "[$(date)] Nettoyage : $DELETED fichier(s) supprime(s) (> $KEEP_DAYS jours)" >> "$LOG_FILE"
fi
