#!/bin/sh
# Deploy otomatis MANABI di VPS Awan dari Git, dengan rollback. Tanpa Coolify, tanpa secret di GitHub:
# VPS sendiri yang menarik commit terbaru (pull-based), jadi tidak perlu membuka SSH untuk GitHub Actions.
#
#   manabi-deploy.sh check      deploy hanya jika ada commit baru di BRANCH yang CI-nya hijau (timer tiap 1 menit)
#   manabi-deploy.sh deploy     deploy commit terbaru BRANCH sekarang (CI tetap harus hijau, FORCE=1 melewati)
#   manabi-deploy.sh rollback   kembali ke image commit sebelumnya (tanpa build)
#   manabi-deploy.sh status     tampilkan commit yang sedang jalan dan sebelumnya
#
# Alur deploy: fetch -> cek CI GitHub -> build image bertag commit -> backup DB -> migrasi Alembic (jika ada
# revisi baru) -> ganti backend -> ganti frontend -> ganti worker. Backend dan frontend diganti TANPA JEDA (docs/196):
# versi baru dinyalakan di samping yang lama, dan baru melayani pengunjung setelah sehat. Bila tidak sehat, versi baru
# dibuang dan yang lama tetap melayani. Image lama disimpan (KEEP_IMAGES terakhir).
# Catatan: rollback kode tidak membatalkan migrasi database. Migrasi harus tetap kompatibel ke belakang.
#
# Konfigurasi (env atau /etc/manabi-deploy.conf):
#   SRC=/opt/manabi-next/src  BRANCH=main  SUFFIX=prod  ENV_DIR=/root/.manabi-prod  NETWORK=manabi_app
#   REPO=susenoantonio11-ai/manabi  PG_CONTAINER=manabi-postgres  KEEP_IMAGES=5
# File env (chmod 600, tidak pernah dicetak): $ENV_DIR/backend.env, frontend.env, worker.env
set -eu
[ -f /etc/manabi-deploy.conf ] && . /etc/manabi-deploy.conf
SRC="${SRC:-/opt/manabi-next/src}"
BRANCH="${BRANCH:-main}"
SUFFIX="${SUFFIX:-prod}"
ENV_DIR="${ENV_DIR:-/root/.manabi-$SUFFIX}"
NETWORK="${NETWORK:-manabi_app}"
REPO="${REPO:-susenoantonio11-ai/manabi}"
PG_CONTAINER="${PG_CONTAINER:-manabi-postgres}"
KEEP_IMAGES="${KEEP_IMAGES:-5}"
STATE="${STATE:-/var/lib/manabi-deploy/$SUFFIX}"
BACKUP_DIR="${BACKUP_DIR:-/opt/manabi-backups/db}"
DOCKER_SOCK="${DOCKER_SOCK:-/var/run/docker.sock}"
# Berapa kali kesehatan container baru diperiksa (tiap 4 detik) sebelum dianggap gagal
WAIT_TRIES="${WAIT_TRIES:-30}"
WORKER_MEM="${WORKER_MEM:-2500m}"
# Boleh memakai 3 inti, tetapi --cpu-shares rendah: saat situs ramai, situs yang didahulukan.
WORKER_CPUS="${WORKER_CPUS:-3}"
WORKER_SHARES="${WORKER_SHARES:-256}"
# Worker ringan untuk membaca dokumen dan materi, supaya tidak menunggu video selesai (docs/77). QUICK_WORKER=off mematikannya.
QUICK_WORKER="${QUICK_WORKER:-on}"
QUICK_MEM="${QUICK_MEM:-1500m}"
QUICK_CPUS="${QUICK_CPUS:-2}"
# Suara マナビ先生 (Kelas Virtual): VOICEVOX ENGINE versi CPU, hanya di jaringan internal (tanpa port publik).
# TTS_IMAGE=off mematikannya. Image dipasang sekali; ganti versi = ubah tag di sini.
TTS_IMAGE="${TTS_IMAGE:-voicevox/voicevox_engine:cpu-ubuntu24.04-0.26.2}"
TTS_MEM="${TTS_MEM:-1500m}"
TTS_CPUS="${TTS_CPUS:-2}"
TTS_MIN_FREE_GB="${TTS_MIN_FREE_GB:-10}"
# Suara Indonesia dan Inggris (docs/61): Supertonic 3, image dibangun dari deploy/tts-multi. TTS_MULTI=off mematikannya.
TTS_MULTI="${TTS_MULTI:-on}"
TTS_MULTI_MEM="${TTS_MULTI_MEM:-1500m}"

BACKEND="manabi-backend-$SUFFIX"
FRONTEND="manabi-frontend-$SUFFIX"
WORKER_API="manabi-worker-api-$SUFFIX"
WORKER="manabi-worker-$SUFFIX"
QUICK="manabi-worker-quick-$SUFFIX"
TTS="manabi-tts-$SUFFIX"
TTS_M="manabi-tts-multi-$SUFFIX"
LOCK="${LOCK:-/run/manabi-deploy-$SUFFIX.lock}"

log() { echo "$(date -u +%FT%TZ) [$SUFFIX] $*"; }
die() { log "GAGAL: $*"; exit 1; }
mkdir -p "$STATE"

# Satu deploy sekaligus
exec 9>"$LOCK"
flock -n 9 || { log "deploy lain sedang berjalan, lewati"; exit 0; }

current() { cat "$STATE/current" 2>/dev/null || true; }
previous() { cat "$STATE/previous" 2>/dev/null || true; }

# Nama job di .github/workflows/ci.yml. Job ci.yml yang diganti namanya = ganti juga di sini.
CI_CHECKS="${CI_CHECKS:-backend frontend deploy-config secret-scan}"

# Baca JSON check-runs dari stdin, sukses hanya bila SEMUA CI_CHECKS ada dan hijau.
ci_passed() {
  python3 -c '
import json, sys
runs = [r for r in json.load(sys.stdin)["check_runs"] if r["app"]["slug"] == "github-actions"]
for name in sys.argv[1:]:
    mine = [r for r in runs if r["name"] == name]
    if not mine or any(r["status"] != "completed" or r["conclusion"] not in ("success", "skipped", "neutral") for r in mine):
        sys.exit(1)' $CI_CHECKS
}

ci_green() {
  # Hanya tes milik MANABI sendiri (repo publik: API tanpa token). Pemeriksaan lain di commit yang sama, misalnya Dependabot
  # yang gagal membuat pembaruan atau sisa Vercel, tidak boleh menahan deploy.
  sha="$1"
  json=$(curl -fsSL "https://api.github.com/repos/$REPO/commits/$sha/check-runs?per_page=100") || return 1
  printf '%s' "$json" | ci_passed
}

wait_healthy() {
  name="$1"; tries="${2:-$WAIT_TRIES}"
  i=0
  while [ "$i" -lt "$tries" ]; do
    st=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$name" 2>/dev/null || echo missing)
    [ "$st" = healthy ] && return 0
    [ "$st" = exited ] || [ "$st" = missing ] && return 1
    i=$((i + 1)); sleep 4
  done
  return 1
}

# Argumen kedua = nama container sementara selama versi baru disiapkan (lihat swap_live)
run_backend() {
  docker run -d --name "${2:-$BACKEND}" --restart unless-stopped --network "$NETWORK" \
    --env-file "$ENV_DIR/backend.env" -e RUN_MIGRATIONS=false -e "TTS_URL=$(tts_url)" -e "TTS_MULTI_URL=$(tts_multi_url)" "manabi-backend:$1" >/dev/null
}
run_frontend() {
  docker run -d --name "${2:-$FRONTEND}" --restart unless-stopped --network "$NETWORK" --memory 512m \
    --health-cmd "node -e \"fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))\"" \
    --health-interval 10s --health-retries 3 --health-start-period 10s \
    --env-file "$ENV_DIR/frontend.env" -e "API_ORIGIN=http://$BACKEND:8000" "manabi-frontend:$1" >/dev/null
}
run_worker_api() {
  docker run -d --name "$WORKER_API" --restart unless-stopped --network "$NETWORK" --memory 768m \
    --env-file "$ENV_DIR/worker.env" "manabi-ai-worker:$1" \
    uvicorn app.worker.remote.api:app --host 0.0.0.0 --port 8000 >/dev/null
}
run_worker() {
  docker run -d --name "$WORKER" --restart unless-stopped --network "$NETWORK" \
    --memory "$WORKER_MEM" --cpus "$WORKER_CPUS" --cpu-shares "$WORKER_SHARES" --stop-timeout 90 \
    -v "manabi_models_$SUFFIX:/models" -v "manabi_worker_tmp_$SUFFIX:/tmp/manabi-worker" \
    --env-file "$ENV_DIR/worker.env" "manabi-ai-worker:$1" \
    celery -A app.worker.remote.tasks:celery_app worker --pool=solo --concurrency=1 -Q transcription \
    --loglevel=INFO --without-gossip --without-mingle >/dev/null
}
run_quick() {
  docker run -d --name "$QUICK" --restart unless-stopped --network "$NETWORK" \
    --memory "$QUICK_MEM" --cpus "$QUICK_CPUS" --cpu-shares "$WORKER_SHARES" --stop-timeout 90 \
    -v "manabi_models_$SUFFIX:/models" --env-file "$ENV_DIR/worker.env" -e MANABI_QUEUE=quick "manabi-ai-worker:$1" \
    celery -A app.worker.remote.tasks:celery_app worker --pool=solo --concurrency=1 -Q quick -n quick@%h \
    --loglevel=INFO --without-gossip --without-mingle >/dev/null
}

# Worker ringan selalu memakai versi yang sama dengan worker utama. Dipanggil tiap siklus timer, murah bila sudah jalan.
ensure_quick() {
  [ "$QUICK_WORKER" = off ] && return 0
  [ -f "$ENV_DIR/worker.env" ] || return 0
  q_tag="$(current)"
  [ -n "$q_tag" ] && docker image inspect "manabi-ai-worker:$q_tag" >/dev/null 2>&1 || return 0
  [ "$(docker inspect -f '{{.State.Running}} {{.Config.Image}}' "$QUICK" 2>/dev/null || true)" = "true manabi-ai-worker:$q_tag" ] && return 0
  swap quick "$QUICK" "$q_tag" "" no
  # Worker utama yang masih memakai batas lama disesuaikan tanpa dimatikan
  docker update --cpus "$WORKER_CPUS" --cpu-shares "$WORKER_SHARES" "$WORKER" >/dev/null 2>&1 || true
}

tts_multi_url() { [ "$TTS_MULTI" = off ] || echo "http://$TTS_M:7788"; }
tts_url() { [ "$TTS_IMAGE" = off ] || echo "http://$TTS:50021"; }

# Pastikan container suara berjalan dengan image yang diminta. Dipanggil tiap siklus timer, murah bila sudah jalan.
# Gagal tidak menghentikan deploy: backend menjawab 503 jujur dan browser kembali ke suara perangkat.
ensure_tts() {
  [ "$TTS_IMAGE" = off ] && return 0
  running=$(docker inspect -f '{{.State.Running}} {{.Config.Image}}' "$TTS" 2>/dev/null || true)
  [ "$running" = "true $TTS_IMAGE" ] && return 0
  # Coba ulang paling cepat tiap jam bila sebelumnya gagal (timer jalan tiap menit)
  if [ -f "$STATE/tts-failed" ] && [ -n "$(find "$STATE/tts-failed" -mmin -60 2>/dev/null)" ]; then return 0; fi
  if ! docker image inspect "$TTS_IMAGE" >/dev/null 2>&1; then
    free_gb=$(df -P -BG "$(docker info -f '{{.DockerRootDir}}' 2>/dev/null || echo /var/lib/docker)" | awk 'NR==2 {gsub("G","",$4); print $4}')
    if [ "${free_gb:-0}" -lt "$TTS_MIN_FREE_GB" ]; then
      log "PERINGATAN: disk sisa ${free_gb}G < ${TTS_MIN_FREE_GB}G, mesin suara tidak dipasang"; touch "$STATE/tts-failed"; return 0
    fi
    log "unduh image suara $TTS_IMAGE"
    docker pull -q "$TTS_IMAGE" >/dev/null 2>&1 || { log "PERINGATAN: unduh $TTS_IMAGE gagal"; touch "$STATE/tts-failed"; return 0; }
  fi
  log "jalankan $TTS ($TTS_IMAGE)"
  docker rm -f "$TTS" >/dev/null 2>&1 || true
  if docker run -d --name "$TTS" --restart unless-stopped --network "$NETWORK" \
       --memory "$TTS_MEM" --cpus "$TTS_CPUS" "$TTS_IMAGE" >/dev/null 2>&1; then
    rm -f "$STATE/tts-failed"
  else
    log "PERINGATAN: $TTS gagal dijalankan"; touch "$STATE/tts-failed"
  fi
}

# Sama untuk suara Indonesia/Inggris. Tag image = hash Dockerfile, jadi dibangun ulang hanya bila Dockerfile berubah.
ensure_tts_multi() {
  [ "$TTS_MULTI" = off ] && return 0
  df_file="$SRC/deploy/tts-multi/Dockerfile"
  [ -f "$df_file" ] || return 0
  m_image="manabi-tts-multi:$(sha256sum "$df_file" | cut -c1-12)"
  running=$(docker inspect -f '{{.State.Running}} {{.Config.Image}}' "$TTS_M" 2>/dev/null || true)
  [ "$running" = "true $m_image" ] && return 0
  if [ -f "$STATE/tts-multi-failed" ] && [ -n "$(find "$STATE/tts-multi-failed" -mmin -60 2>/dev/null)" ]; then return 0; fi
  if ! docker image inspect "$m_image" >/dev/null 2>&1; then
    free_gb=$(df -P -BG "$(docker info -f '{{.DockerRootDir}}' 2>/dev/null || echo /var/lib/docker)" | awk 'NR==2 {gsub("G","",$4); print $4}')
    if [ "${free_gb:-0}" -lt "$TTS_MIN_FREE_GB" ]; then
      log "PERINGATAN: disk sisa ${free_gb}G < ${TTS_MIN_FREE_GB}G, suara Indonesia/Inggris tidak dipasang"; touch "$STATE/tts-multi-failed"; return 0
    fi
    log "bangun image suara $m_image"
    docker build -q -t "$m_image" "$SRC/deploy/tts-multi" >/dev/null || { log "PERINGATAN: bangun $m_image gagal"; touch "$STATE/tts-multi-failed"; return 0; }
  fi
  log "jalankan $TTS_M ($m_image)"
  docker rm -f "$TTS_M" >/dev/null 2>&1 || true
  if docker run -d --name "$TTS_M" --restart unless-stopped --network "$NETWORK" \
       --memory "$TTS_MULTI_MEM" --cpus "$TTS_CPUS" "$m_image" >/dev/null 2>&1; then
    rm -f "$STATE/tts-multi-failed"
  else
    log "PERINGATAN: $TTS_M gagal dijalankan"; touch "$STATE/tts-multi-failed"
  fi
}

exists() { docker container inspect "$1" >/dev/null 2>&1; }

# Matikan dengan tenang: permintaan yang sedang berjalan diberi waktu selesai (uvicorn menunggu paling lama 20 detik)
retire() {
  docker stop -t 30 "$1" >/dev/null 2>&1 || true
  docker rm -f "$1" >/dev/null 2>&1 || true
}

# Rapikan sisa pergantian yang terputus di tengah (mis. VPS dimulai ulang). Nama resmi harus selalu ada pemiliknya.
recover() {
  for r_name in "$BACKEND" "$FRONTEND"; do
    if ! exists "$r_name" && exists "$r_name-old"; then
      docker rename "$r_name-old" "$r_name" && log "$r_name dipulihkan dari pergantian yang terputus"
    fi
    if exists "$r_name"; then
      if exists "$r_name-next"; then docker rm -f "$r_name-next" >/dev/null 2>&1 || true; fi
      if exists "$r_name-old"; then retire "$r_name-old"; fi
    fi
  done
}

# Ganti backend atau frontend tanpa jeda (docs/196). Caddy dan frontend mencari container lewat namanya, jadi nama resmi
# dipindahkan ke versi baru hanya setelah versi itu sehat. Sampai saat itu yang lama tetap melayani.
swap_live() {
  l_kind="$1" l_name="$2" l_new="$3"
  log "siapkan $l_name versi $l_new di samping yang lama"
  docker rm -f "$l_name-next" >/dev/null 2>&1 || true
  if ! "run_$l_kind" "$l_new" "$l_name-next" || ! wait_healthy "$l_name-next"; then
    log "$l_name $l_new tidak sehat, versi lama tetap melayani. Log terakhir:"
    docker logs --tail 30 "$l_name-next" 2>&1 | sed 's/^/    /'
    docker rm -f "$l_name-next" >/dev/null 2>&1 || true
    return 1
  fi
  docker rm -f "$l_name-old" >/dev/null 2>&1 || true
  # Dua pergantian nama dikirim berurutan lewat satu sambungan ke Docker, supaya nama resminya hanya kosong beberapa milidetik
  curl -fsS -o /dev/null -X POST --unix-socket "$DOCKER_SOCK" "http://d/containers/$l_name/rename?name=$l_name-old" \
    --next -fsS -o /dev/null -X POST --unix-socket "$DOCKER_SOCK" "http://d/containers/$l_name-next/rename?name=$l_name" 2>/dev/null || true
  if exists "$l_name-next"; then
    # Belum berpindah (mis. yang lama memang tidak ada, atau curl tidak bisa memakai soket Docker): pakai perintah biasa
    if exists "$l_name"; then docker rename "$l_name" "$l_name-old" || true; fi
    if ! docker rename "$l_name-next" "$l_name"; then
      if exists "$l_name-old"; then docker rename "$l_name-old" "$l_name" || true; fi
      docker rm -f "$l_name-next" >/dev/null 2>&1 || true
      return 1
    fi
  fi
  log "$l_name sekarang $l_new"
  retire "$l_name-old"
}

# Ganti worker ke tag baru: yang lama dihentikan dulu, supaya satu pekerjaan tidak dikerjakan dua kali.
swap() {
  s_kind="$1" s_name="$2" s_new="$3"
  log "ganti $s_name -> $s_new"
  # Worker diberi waktu mengembalikan pekerjaannya ke antrean. Langsung dihapus = pekerjaan itu hilang dan tampak macet.
  case "$s_kind" in worker|quick) docker stop -t 90 "$s_name" >/dev/null 2>&1 || true ;; esac
  docker rm -f "$s_name" >/dev/null 2>&1 || true
  "run_$s_kind" "$s_new"
}

prune_images() {
  for repo in manabi-backend manabi-frontend manabi-ai-worker; do
    keep="$(current) $(previous)"
    docker images "$repo" --format '{{.Tag}} {{.CreatedAt}}' | grep -E '^[0-9a-f]{12} ' | sort -k2 -r \
      | awk -v n="$KEEP_IMAGES" 'NR>n {print $1}' | while read -r tag; do
        case " $keep " in *" $tag "*) continue ;; esac
        docker rmi "$repo:$tag" >/dev/null 2>&1 || true
      done
  done
}

deploy_to() {
  tag="$1" old="$2"
  # Migrasi hanya jika image baru punya revisi Alembic yang belum ada di database
  if ! docker run --rm --network "$NETWORK" --env-file "$ENV_DIR/backend.env" "manabi-backend:$tag" \
       sh -c 'python -m alembic current 2>/dev/null | grep -q "(head)"'; then
    mkdir -p "$BACKUP_DIR"
    f="$BACKUP_DIR/pre-deploy-$tag-$(date -u +%Y%m%d%H%M).dump"
    log "revisi Alembic baru: backup database ke $f"
    # Dump berisi data siswa: hanya root yang boleh membacanya
    (umask 077; docker exec "$PG_CONTAINER" sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$f") || die "backup database gagal"
    [ -s "$f" ] || die "file backup kosong"
    log "jalankan migrasi"
    docker run --rm --network "$NETWORK" --env-file "$ENV_DIR/backend.env" "manabi-backend:$tag" \
      python -m alembic upgrade head || die "migrasi gagal (database belum berubah atau periksa $f)"
  fi
  swap_live backend "$BACKEND" "$tag" || die "backend $tag tidak sehat, $old tetap melayani"
  if ! swap_live frontend "$FRONTEND" "$tag"; then
    [ -n "$old" ] && swap_live backend "$BACKEND" "$old" || true
    die "frontend $tag tidak sehat, $old tetap melayani dan backend dikembalikan ke $old"
  fi
  if [ -f "$ENV_DIR/worker.env" ]; then
    swap worker_api "$WORKER_API" "$tag" || true
    swap worker "$WORKER" "$tag" || true
  fi
  [ -n "$old" ] && [ "$old" != "$tag" ] && echo "$old" > "$STATE/previous"
  echo "$tag" > "$STATE/current"
  ensure_quick || true
  log "SELESAI: $SUFFIX sekarang menjalankan $tag"
}

# Setelah deploy sukses, pasang versi terbaru skrip ini dan unit systemd dari repo (berlaku di siklus berikutnya)
self_update() {
  if ! cmp -s "$SRC/deploy/manabi-deploy.sh" /usr/local/bin/manabi-deploy.sh; then
    install -m 755 "$SRC/deploy/manabi-deploy.sh" /usr/local/bin/manabi-deploy.sh.new &&
      mv /usr/local/bin/manabi-deploy.sh.new /usr/local/bin/manabi-deploy.sh && log "skrip deploy diperbarui"
  fi
  if ! cmp -s "$SRC/deploy/manabi-offsite-backup.sh" /usr/local/bin/manabi-offsite-backup.sh; then
    install -m 755 "$SRC/deploy/manabi-offsite-backup.sh" /usr/local/bin/manabi-offsite-backup.sh.new &&
      mv /usr/local/bin/manabi-offsite-backup.sh.new /usr/local/bin/manabi-offsite-backup.sh && log "skrip backup luar VPS diperbarui"
  fi
  changed=0
  for u in manabi-deploy.service manabi-deploy.timer manabi-offsite-backup.service manabi-offsite-backup.timer; do
    if ! cmp -s "$SRC/deploy/systemd/$u" "/etc/systemd/system/$u"; then
      cp "$SRC/deploy/systemd/$u" "/etc/systemd/system/$u"; changed=1
    fi
  done
  if [ "$changed" = 1 ]; then
    systemctl daemon-reload && systemctl restart manabi-deploy.timer && log "unit systemd diperbarui"
    systemctl enable --now manabi-offsite-backup.timer || log "PERINGATAN: timer backup luar VPS tidak aktif"
  fi
}

build() {
  tag="$1"
  log "build image $tag"
  docker build -q -t "manabi-backend:$tag" "$SRC/backend" >/dev/null
  docker build -q --build-arg "API_ORIGIN=http://$BACKEND:8000" -t "manabi-frontend:$tag" "$SRC/frontend" >/dev/null
  if [ -f "$ENV_DIR/worker.env" ]; then
    docker build -q -f "$SRC/backend/Dockerfile.worker" -t "manabi-ai-worker:$tag" "$SRC/backend" >/dev/null
  fi
}

cmd="${1:-status}"
case "$cmd" in
  status)
    echo "sekarang: $(current)  sebelumnya: $(previous)"
    docker ps --filter "name=-$SUFFIX" --format '{{.Names}}  {{.Image}}  {{.Status}}'
    ;;
  check|deploy)
    for f in backend.env frontend.env; do [ -f "$ENV_DIR/$f" ] || die "$ENV_DIR/$f tidak ada"; done
    recover
    ensure_tts || true
    ensure_tts_multi || true
    ensure_quick || true
    git -C "$SRC" fetch -q --depth 20 origin "$BRANCH"
    sha=$(git -C "$SRC" rev-parse FETCH_HEAD); tag=$(printf '%s' "$sha" | cut -c1-12)
    if [ "$cmd" = check ] && [ "$tag" = "$(current)" ]; then exit 0; fi
    if [ "${FORCE:-0}" != 1 ] && ! ci_green "$sha"; then
      log "CI untuk $tag belum hijau atau belum selesai, lewati"; exit 0
    fi
    # Checkout terlepas di folder deploy saja (bukan /opt/manabi). Perubahan lokal di folder ini ditolak.
    if [ -n "$(git -C "$SRC" status --porcelain --untracked-files=no)" ]; then
      die "$SRC punya perubahan yang belum di-commit, deploy dibatalkan (commit atau simpan dulu)"
    fi
    git -C "$SRC" checkout -q --detach "$sha"
    build "$tag"
    deploy_to "$tag" "$(current)"
    prune_images
    self_update
    ;;
  rollback)
    prev=$(previous); [ -n "$prev" ] || die "belum ada versi sebelumnya"
    cur=$(current)
    log "rollback $cur -> $prev"
    recover
    swap_live backend "$BACKEND" "$prev" || die "backend $prev tidak sehat"
    swap_live frontend "$FRONTEND" "$prev" || die "frontend $prev tidak sehat"
    if [ -f "$ENV_DIR/worker.env" ] && docker image inspect "manabi-ai-worker:$prev" >/dev/null 2>&1; then
      swap worker_api "$WORKER_API" "$prev" || true
      swap worker "$WORKER" "$prev" || true
    fi
    echo "$cur" > "$STATE/previous"; echo "$prev" > "$STATE/current"
    ensure_quick || true
    log "SELESAI: rollback ke $prev"
    ;;
  *) echo "pemakaian: $0 status|check|deploy|rollback" >&2; exit 2 ;;
esac
