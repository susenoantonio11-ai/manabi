#!/bin/sh
# Backup MANABI ke LUAR VPS, terenkripsi (restic), ke bucket S3 seperti Cloudflare R2 atau Backblaze B2 (docs/206).
# Isi: database PostgreSQL, semua file user (volume Garage), dan file env produksi. Semuanya dienkripsi di VPS sebelum
# dikirim, jadi penyedia bucket tidak bisa membacanya. Hanya bagian yang berubah yang dikirim.
#
#   manabi-offsite-backup.sh setup     isi alamat bucket dan kunci (diketik sendiri di terminal, tidak ditampilkan)
#   manabi-offsite-backup.sh run       backup sekarang (timer: tiap malam 03.15 WIB, Minggu sekalian verify)
#   manabi-offsite-backup.sh verify    ambil kembali dari bucket, lalu restore database ke container sementara
#   manabi-offsite-backup.sh status    backup sukses terakhir dan daftar snapshot
#
# Sebelum setup dijalankan, `run` hanya mencatat pesan lalu selesai. Tidak ada perintah yang mengubah data produksi.
set -eu
CONF="${CONF:-/etc/manabi-offsite.env}"
STATE="${STATE:-/var/lib/manabi-offsite}"
CACHE="${CACHE:-/var/cache/manabi-restic}"
LOCK="${LOCK:-/run/manabi-offsite.lock}"
PG_CONTAINER="${PG_CONTAINER:-manabi-postgres}"
GARAGE_CONTAINER="${GARAGE_CONTAINER:-manabi-garage}"
GARAGE_META="${GARAGE_META:-manabi_garage_meta}"
GARAGE_DATA="${GARAGE_DATA:-manabi_garage_data}"
ENV_DIR="${ENV_DIR:-/root/.manabi-prod}"
GARAGE_TOML="${GARAGE_TOML:-/opt/manabi-next/garage.toml}"
RESTIC_IMAGE="${RESTIC_IMAGE:-restic/restic:0.18.1}"
LIMIT_UPLOAD="${LIMIT_UPLOAD:-2000}"   # KiB per detik, supaya situs tetap lancar
RESTIC_DOCKER_ARGS="${RESTIC_DOCKER_ARGS:-}"
umask 077

log() { echo "$(date -u +%FT%TZ) [offsite] $*"; }
die() { log "GAGAL: $*"; exit 1; }

restic() {
  # shellcheck disable=SC2086
  docker run --rm --hostname manabi-vps --cpus 1 --memory 1g --env-file "$CONF" \
    -v "$CACHE:/root/.cache/restic" -v "$STATE/staging:/backup/db:ro" \
    -v "$GARAGE_META:/backup/garage-meta:ro" -v "$GARAGE_DATA:/backup/garage-data:ro" \
    -v "$ENV_DIR:/backup/env:ro" -v "$GARAGE_TOML:/backup/garage.toml:ro" \
    $RESTIC_DOCKER_ARGS "$RESTIC_IMAGE" "$@"
}

ask() { # ask PESAN [rahasia]
  [ "${2:-}" != rahasia ] || stty -echo   # sebelum pertanyaan tampil, supaya tempelan yang cepat pun tidak terlihat
  printf '%s: ' "$1" >&2
  read -r a || a=
  if [ "${2:-}" = rahasia ]; then stty echo; echo >&2; fi
  [ -n "$a" ] || { echo "Kosong, dibatalkan." >&2; exit 1; }
  printf '%s' "$a"
}

setup() {
  [ -t 0 ] || die "setup harus dijalankan langsung di terminal"
  [ ! -e "$CONF" ] || die "$CONF sudah ada. Pindahkan dulu kalau memang mau mengulang"
  trap 'stty echo 2>/dev/null || true' EXIT
  echo "Contoh alamat: https://<account-id>.r2.cloudflarestorage.com atau https://s3.<region>.backblazeb2.com"
  s_url=$(ask "Alamat S3 (endpoint)"); s_bucket=$(ask "Nama bucket")
  s_id=$(ask "Access Key ID"); s_key=$(ask "Secret Access Key (tidak terlihat saat diketik)" rahasia)
  case "$s_url" in https://*) ;; *) die "alamat harus diawali https://" ;; esac
  s_pass=$(openssl rand -hex 24)
  mkdir -p "$STATE/staging" "$CACHE"
  printf 'RESTIC_REPOSITORY=s3:%s/%s/manabi\nRESTIC_PASSWORD=%s\nAWS_ACCESS_KEY_ID=%s\nAWS_SECRET_ACCESS_KEY=%s\nAWS_DEFAULT_REGION=auto\n' \
    "${s_url%/}" "$s_bucket" "$s_pass" "$s_id" "$s_key" > "$CONF"
  if ! restic init; then rm -f "$CONF"; die "bucket tidak bisa dipakai. Periksa alamat, nama bucket, dan izin kunci, lalu ulangi"; fi
  echo
  echo "KATA SANDI ENKRIPSI BACKUP: $s_pass"
  echo "Simpan sekarang di pengelola kata sandi, di luar VPS. Tanpa ini backup TIDAK BISA dibuka kalau VPS hilang."
  s_ok=$(ask "Ketik SUDAH kalau sudah disimpan")
  [ "$s_ok" = SUDAH ] || echo "Kata sandinya masih ada di $CONF. Segera simpan di luar VPS."
  echo "Siap. Backup pertama: systemctl start --no-block manabi-offsite-backup.service"
}

run() {
  mkdir -p "$STATE/staging" "$CACHE"
  out="$STATE/staging/manabi.dump"
  docker exec "$PG_CONTAINER" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -Z 6 --no-owner' > "$out.part" || die "pg_dump gagal"
  docker exec -i "$PG_CONTAINER" pg_restore --list < "$out.part" > /dev/null || die "dump tidak terbaca"
  mv "$out.part" "$out"
  docker exec "$PG_CONTAINER" sh -c 'pg_dumpall -U "$POSTGRES_USER" --globals-only --no-role-passwords' > "$STATE/staging/globals.sql" || die "pg_dumpall gagal"
  # Salinan metadata yang utuh diambil SEBELUM blok data, jadi semua blok yang disebutnya ikut terbawa.
  # db.lmdb yang sedang ditulis tidak disalin.
  docker exec "$GARAGE_CONTAINER" /garage meta snapshot > /dev/null 2>&1 || die "snapshot metadata Garage gagal"
  restic unlock > /dev/null || die "bucket tidak bisa dihubungi"
  rc=0
  restic backup --host manabi-vps --tag harian --limit-upload "$LIMIT_UPLOAD" --exclude /backup/garage-meta/db.lmdb /backup || rc=$?
  # 3 = ada file yang hilang saat dibaca (file dihapus user di tengah backup). Snapshot tetap jadi.
  [ "$rc" = 0 ] || [ "$rc" = 3 ] || die "restic backup keluar dengan kode $rc"
  [ "$rc" = 0 ] || log "PERINGATAN: sebagian file tidak terbaca, lihat pesan di atas"
  # Yang wajib harus benar-benar ada di bucket, apa pun kode keluarnya
  isi=$(restic ls latest --recursive --host manabi-vps --tag harian /backup/db /backup/env /backup/garage-meta) || die "snapshot tidak bisa dibaca"
  for f in /backup/db/manabi.dump /backup/db/globals.sql /backup/env/backend.env /backup/garage-meta/snapshots/20; do
    case "$isi" in *"$f"*) ;; *) die "$f tidak ikut terkirim" ;; esac
  done
  restic forget --host manabi-vps --tag harian --keep-daily 14 --keep-weekly 8 --keep-monthly 6 --prune || die "merapikan snapshot lama gagal"
  date -u +%FT%TZ > "$STATE/last-ok"
  log "OK: backup luar VPS selesai"
}

verify() {
  v="$STATE/verify"; c="manabi-offsite-verify"
  rm -rf "$v"; mkdir -p "$v"
  trap 'docker rm -fv "$c" >/dev/null 2>&1 || true; rm -rf "$v"' EXIT
  restic check --read-data-subset=5% || die "isi bucket rusak atau tidak lengkap"
  restic dump latest /backup/db/manabi.dump > "$v/manabi.dump" || die "dump tidak bisa diambil dari bucket"
  # Restore ke container sekali pakai tanpa jaringan, bukan ke Postgres produksi
  docker rm -fv "$c" > /dev/null 2>&1 || true
  docker run -d --name "$c" --network none --memory 512m -e POSTGRES_PASSWORD=uji -e POSTGRES_DB=uji \
    "$(docker inspect -f '{{.Config.Image}}' "$PG_CONTAINER")" > /dev/null
  i=0; until docker exec "$c" pg_isready -h 127.0.0.1 -U postgres -d uji > /dev/null 2>&1; do
    i=$((i + 1)); [ "$i" -lt 60 ] || die "container uji tidak siap"; sleep 1; done
  docker exec -i "$c" pg_restore -U postgres -d uji --no-owner --no-privileges --exit-on-error < "$v/manabi.dump" || die "restore dari bucket gagal"
  n=$(docker exec "$c" psql -U postgres -d uji -tAc 'select count(*) from users')
  date -u +%FT%TZ > "$STATE/last-verify"
  log "OK: backup di bucket bisa dipulihkan ($n user)"
}

cmd="${1:-status}"
case "$cmd" in
  setup) setup ;;
  run|verify)
    [ -f "$CONF" ] || { log "belum disetel, lewati. Jalankan: manabi-offsite-backup.sh setup"; exit 0; }
    exec 9>"$LOCK"; flock -n 9 || { log "backup lain sedang berjalan, lewati"; exit 0; }
    if [ "$cmd" = run ]; then run; [ "$(date +%u)" != 7 ] || verify; else verify; fi ;;
  status)
    [ -f "$CONF" ] || { echo "belum disetel (setup)"; exit 0; }
    echo "backup sukses terakhir: $(cat "$STATE/last-ok" 2>/dev/null || echo belum ada)"
    echo "verifikasi terakhir: $(cat "$STATE/last-verify" 2>/dev/null || echo belum ada)"
    restic snapshots --compact ;;
  *) echo "pemakaian: $0 setup|run|verify|status" >&2; exit 2 ;;
esac
