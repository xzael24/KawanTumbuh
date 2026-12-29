#!/usr/bin/env bash
# Backup harian database dan foto. Cron: 0 2 * * * /path/ke/infra/backup.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1  # Git Bash di Windows jangan mengubah path di dalam container
cd "$(dirname "$0")"
umask 077
DIR="${BACKUP_DIR:-$HOME/kawantumbuh-backups}"  # di luar repo, karena berisi data anak
mkdir -p "$DIR"
TS="$(date +%Y%m%d-%H%M%S)"
docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$DIR/db-$TS.dump.tmp"
mv "$DIR/db-$TS.dump.tmp" "$DIR/db-$TS.dump"
docker compose exec -T api tar -C /data -czf - media > "$DIR/media-$TS.tgz.tmp"
mv "$DIR/media-$TS.tgz.tmp" "$DIR/media-$TS.tgz"
find "$DIR" -type f \( -name 'db-*.dump' -o -name 'media-*.tgz' \) -mtime +7 -delete
