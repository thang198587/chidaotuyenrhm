#!/usr/bin/env bash
# Sao lưu CSDL và tệp tải lên mỗi đêm lúc 01:00, giữ KEEP_DAYS ngày.
# Nên đồng bộ thư mục ./backups sang nơi lưu trữ khác (NAS, Object Storage) để phòng sự cố máy chủ.
set -euo pipefail
while true; do
  now=$(date +%s); next=$(date -d "tomorrow 01:00" +%s); sleep $((next - now))
  stamp=$(date +%Y%m%d-%H%M)
  pg_dump -h db -U qltt -Fc qltt > "/backups/db-$stamp.dump"
  tar -czf "/backups/uploads-$stamp.tar.gz" -C /data uploads
  find /backups -type f -mtime +"${KEEP_DAYS:-30}" -delete
  echo "[$(date)] Đã sao lưu $stamp"
done
