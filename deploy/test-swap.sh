#!/bin/sh
# Uji pergantian versi tanpa jeda (docs/196): skrip deploy yang sebenarnya mengganti dua versi backend dan frontend di
# belakang Caddy, sementara situsnya terus diakses. Permintaan tidak boleh gagal (batasnya 3 dari ribuan). Butuh Docker.
#   sh deploy/test-swap.sh
#   SCRIPT=... menguji skrip lain. ID=nama memakai image manabi-backend:<nama>a, <nama>b (dan frontend) yang sudah ada.
set -eu
sh -n "$(dirname "$0")/manabi-offsite-backup.sh"   # skrip backup luar VPS (docs/206) ikut diperiksa sintaksnya
cd "$(dirname "$0")"
SCRIPT="${SCRIPT:-./manabi-deploy.sh}"
T=$(mktemp -d); ID="${ID:-swaptest$$}"
export SUFFIX="$ID" ENV_DIR="$T/env" STATE="$T/state" NETWORK="$ID" SRC="$T/none" TTS_IMAGE=off TTS_MULTI=off QUICK_WORKER=off WAIT_TRIES=6 LOCK="$T/lock"
B="manabi-backend-$ID" F="manabi-frontend-$ID"
clean() {
  docker rm -f "$ID-client" "$ID-caddy" "$B" "$B-next" "$B-old" "$F" "$F-next" "$F-old" >/dev/null 2>&1 || true
  docker network rm "$ID" >/dev/null 2>&1 || true
  for v in a b bad; do docker rmi -f "manabi-backend:$ID$v" "manabi-frontend:$ID$v" >/dev/null 2>&1 || true; done
  rm -rf "$T"
}
trap clean EXIT
mkdir -p "$T/env" "$T/state" "$T/img"; : > "$T/env/backend.env"; : > "$T/env/frontend.env"

cat > "$T/img/back.js" <<'J'
// Mulai lambat seperti server asli, /api/v1/slow selesai setelah 3 detik, versi "bad" langsung mati.
const v = process.env.V;
if (v === "bad") process.exit(1);
const s = require("http").createServer((q, r) => setTimeout(() => r.end(v), q.url.endsWith("/slow") ? 3000 : 5));
setTimeout(() => s.listen(8000), 4000);
// Seperti uvicorn dan Next: berhenti menerima, permintaan yang berjalan diselesaikan, sambungan yang menganggur ditutup
process.on("SIGTERM", () => { s.close(() => process.exit(0)); setInterval(() => s.closeIdleConnections(), 50); });
J
cat > "$T/img/front.js" <<'J'
const http = require("http"), v = process.env.V;
const s = http.createServer((q, r) => {
  if (!q.url.startsWith("/api/")) return r.end(v);
  // Sambungan baru untuk setiap permintaan, seperti penerus /api di Next
  http.get(process.env.API_ORIGIN + q.url, { agent: false }, (b) => { r.statusCode = b.statusCode; b.pipe(r); })
    .on("error", (e) => { r.statusCode = 502; r.end(e.code); });
});
setTimeout(() => s.listen(3000), 2000);
// Seperti uvicorn dan Next: berhenti menerima, permintaan yang berjalan diselesaikan, sambungan yang menganggur ditutup
process.on("SIGTERM", () => { s.close(() => process.exit(0)); setInterval(() => s.closeIdleConnections(), 50); });
J
cat > "$T/img/client.js" <<'J'
// Pengunjung: halaman dan API tiap 10 ms bergantian, dan satu permintaan panjang tiap 200 ms.
const http = require("http"); let ok = 0, n = 0, bad = {}, first = 0, last = 0;
const fail = (e) => { bad[e] = (bad[e] || 0) + 1; first ||= Date.now(); last = Date.now(); };
const hit = (p) => http.get(`http://${process.env.HOST}${p}`, (r) => {
  let t = ""; r.on("data", (d) => (t += d)); r.on("aborted", () => fail("aborted"));
  r.on("end", () => (r.statusCode === 200 ? ok++ : fail(`${p} ${r.statusCode} ${t.slice(0, 20)}`)));
}).on("error", (e) => fail(e.code));
const a = setInterval(() => hit(n++ % 2 ? "/login" : "/api/v1/health"), 10), b = setInterval(() => hit("/api/v1/slow"), 200);
process.on("SIGTERM", () => { clearInterval(a); clearInterval(b);
  setTimeout(() => { console.log(JSON.stringify({ ok, bad, gapMs: last - first, failed: Object.values(bad).reduce((x, y) => x + y, 0) })); process.exit(0); }, 5000); });
J
printf ':80 {\n\treverse_proxy %s:3000\n}\n' "$F" > "$T/img/Caddyfile"
if ! docker image inspect "manabi-backend:${ID}a" >/dev/null 2>&1; then
  for v in a b bad; do
    printf 'FROM node:22-alpine\nENV V=%s\nCOPY back.js /s.js\nHEALTHCHECK --interval=2s --retries=3 CMD wget -qO- http://127.0.0.1:8000/api/v1/health\nCMD ["node","/s.js"]\n' "$v" \
      | docker build -q -t "manabi-backend:$ID$v" -f - "$T/img" >/dev/null
    printf 'FROM node:22-alpine\nENV V=%s\nCOPY front.js /s.js\nCMD ["node","/s.js"]\n' "$v" | docker build -q -t "manabi-frontend:$ID$v" -f - "$T/img" >/dev/null
  done
  MOCK=1
fi
docker network create "$ID" >/dev/null
get() { docker exec "$F" wget -qO- "http://$F:3000$1"; }
want() { [ -z "${MOCK:-}" ] && return 0; got="$(get /api/v1/health)$(get /login)"; [ "$got" = "$1" ] || { echo "GAGAL: versi $got, seharusnya $1"; exit 1; }; }
left() { [ -z "$(docker ps -aq --filter "name=$ID-next" --filter "name=$ID-old")" ] || { echo "GAGAL: container sisa"; exit 1; }; }

echo "${ID}a" > "$STATE/previous"; echo none > "$STATE/current"
sh "$SCRIPT" rollback; want aa
docker run -d --name "$ID-caddy" --network "$ID" -v "$T/img/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2-alpine >/dev/null
docker run -d --name "$ID-client" --network "$ID" -e "HOST=$ID-caddy" -v "$T/img/client.js:/c.js:ro" node:22-alpine node /c.js >/dev/null
sleep 3

echo "== ganti versi sambil situs diakses"
echo "${ID}b" > "$STATE/previous"; echo "${ID}a" > "$STATE/current"
sh "$SCRIPT" rollback; want bb; left

echo "== versi rusak tidak boleh menggantikan versi yang sehat"
echo "${ID}bad" > "$STATE/previous"
if sh "$SCRIPT" rollback; then echo "GAGAL: versi rusak diterima"; exit 1; fi
want bb; left

docker stop -t 15 "$ID-client" >/dev/null
out=$(docker logs "$ID-client" 2>&1); echo "pengunjung: $out"
# Nama resminya kosong beberapa milidetik saat dipindahkan, jadi paling banyak 3 dari ribuan permintaan boleh gagal.
# Cara lama menggagalkan ribuan.
n=$(printf '%s' "$out" | sed -n 's/.*"failed":\([0-9]*\).*/\1/p')
[ -n "$n" ] && [ "$n" -le 3 ] || { echo "GAGAL: ${n:-?} permintaan gagal"; exit 1; }

echo "== pergantian yang terputus di tengah dipulihkan"
docker rename "$B" "$B-old"
echo "${ID}a" > "$STATE/previous"
sh "$SCRIPT" rollback; want aa; left
echo "LULUS"
