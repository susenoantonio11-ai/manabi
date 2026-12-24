// E2E docs/101: video Sensei lengkap dengan papan. Papan digambar halaman sungguhan, lalu disusun sensei_film.py sungguhan.
// Hanya jawaban server dan penyimpanan berkasnya yang ditiru. Hasilnya dibandingkan dengan tampilan pemutar di layar.
//   CLIP=<mp4 hasil sensei_video.convert, gambar di atas dan topeng di bawah>. PY=<python backend>. SHOTS=<folder> menyimpan hasilnya.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, CLIP, PY = "python3" } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const work = mkdtempSync(join(tmpdir(), "papan-"));
const clip = readFileSync(CLIP);
const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height:format=duration", "-of", "json", CLIP]));
const { width, height } = probe.streams.find((s) => s.width);
const duration = Number(probe.format.duration);
const ID = "00000000-0000-4000-8000-00000000000a";
const film = join(work, "film.mp4");
let sent = null;
// Penyimpanan tiruan di alamat lain, seperti object storage
const store = createServer((q, r) => {
  r.setHeader("access-control-allow-origin", "*");
  if (q.method === "POST") {
    const parts = [];
    q.on("data", (d) => parts.push(d));
    q.on("end", () => {
      const raw = Buffer.concat(parts), from = raw.indexOf("\r\n\r\n", raw.indexOf('name="file"')) + 4;
      sent = raw.subarray(from, raw.lastIndexOf("\r\n--"));
      r.writeHead(204).end();
    });
    return;
  }
  r.writeHead(200, { "content-type": "video/mp4", "content-disposition": "attachment; filename*=UTF-8''papan.mp4" });
  r.end(readFileSync(film));
});
await new Promise((r) => store.listen(0, r));
const STORE = `http://localhost:${store.address().port}/berkas`;
const browser = await chromium.launch({ env: { ...process.env, LC_ALL: "C.UTF-8" } });
const errors = [];

for (const [size, viewport] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const at = (id) => page.locator(`[data-testid=${id}]`);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const shot = async (name, sel) => {
    if (!SHOTS) return;
    await page.locator(sel).evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}-${size}.png` });
  };
  const fits = async (what) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: ${what} tanpa geser samping`);
  const api = `${B}/api/v1/admin/explainer-videos`;
  const g = (await (await page.request.get(`${B}/api/v1/grammar`)).json()).find((x) => x.pattern.includes("にほかならない"));
  const key = `grammar:${g.id}`;
  const made = await page.request.post(`${api}/draft`, { data: { key, lang: "ja" } });
  ok(made.ok(), `${size}: bentuk data diambil dari server`);
  const seed = await made.json();
  const cap = (start, text, role = null, n = null, more = {}) => ({ start, end: start + 1.2, text, tokens: [], big: false, note: !!role, role, n, ai: null, look: null, art: null, ...more });
  const captions = [
    cap(0.5, "皆さん、こんにちは。"),
    cap(2, "Tidak lain adalah, itulah sebabnya", "meaning", 0),
    cap(2, "", "art", null, { art: { kind: "camera", of: null, w: 110, h: 88, turn: 0, strokes: [] } }),
    cap(3, "Menegaskan alasan atau inti yang sebenarnya", "text", 1),
    cap(4, "Tulisan resmi, pidato, dan berita", "when", 2),
    cap(5.5, "名詞 ＋ にほかならない", "form", 3),
    cap(8, "合格できたのは、努力の結果にほかならない。", "example", 10),
    cap(11, "愛＿＿＿＿。", "quiz", 11),
    cap(13, "にほかならない", "key", 12),
  ].map((c) => ({ ...c, tokens: c.role === "example" ? [{ s: "合格", r: "ごうかく" }, { s: "できたのは、" }, { s: "努力", r: "どりょく" }, { s: "の" }, { s: "結果", r: "けっか" }, { s: "にほかならない。" }] : [] }));
  const scenes = [{ start: 0, kind: "pattern", ref: null, focus_option: null, order: [], checked: false }, ...["question", "answer"].map((kind, i) => ({ start: 16 + i * 2, kind, ref: 1, focus_option: null, order: [], checked: false }))];
  const base = { ...seed, id: ID, status: "review", filename: "sensei.mp4", download: true, download_board: true, duration, width, height: height / 2, keyed: true, script: [], scenes, captions, heard: [], match: scenes.map(() => ({ score: null, heard: "" })), maker: null, material: null, version: 1, gestures: null, assistant: null, board: null };
  const looks = new Set();
  let built = false;
  sent = null;
  await page.route(new RegExp("/api/v1/admin/explainer-videos(/|$|\\?)"), async (r) => {
    const url = new URL(r.request().url()), path = url.pathname.split("/explainer-videos")[1] ?? "";
    const json = (j, status = 200) => r.fulfill({ status, json: j });
    if (path === "") return json([{ id: ID, key, kind: "grammar", title: base.title, lang: "ja", status: "review", progress: 100, maker: null, fixed: 0, repair: false, created_at: "2026-12-24T01:00:00Z" }]);
    if (path === `/${ID}`) return json(base);
    if (path === `/${ID}/download-board`) {
      looks.add(url.searchParams.get("look"));
      if (!sent) return json({ state: "draw", url: null, upload: { url: STORE, fields: { key: "papan.bin" } } });
      if (!built) {
        built = true;
        writeFileSync(join(work, "papan.bin"), sent);
        execFileSync(PY, ["-c", "import sys; from pathlib import Path; from app.worker.sensei_film import build; build(*[Path(p) for p in sys.argv[1:4]], True)", CLIP, join(work, "papan.bin"), film], { cwd: new URL("../backend", import.meta.url).pathname, stdio: "inherit" });
        return json({ state: "making", url: null, upload: null });
      }
      return json({ state: "ready", url: STORE, upload: null });
    }
    return r.continue();
  });
  await page.route(`**/study/explainers/videos/*/url`, (r) => r.fulfill({ json: { url: `${B}/__clip.mp4`, expires_in: 3600 } }));
  await page.route("**/__clip.mp4", (r) => r.fulfill({ contentType: "video/mp4", body: clip }));

  await page.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(key)}`);
  await at("exv-items").locator("button").first().click();
  await at("exv-download-board").waitFor();
  ok(await at("exv-download").count() === 1, `${size}: unduhan Sensei saja tetap ada`);
  await at("exv-download-board").scrollIntoViewIfNeeded();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-tombol-${size}.png` });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: tanpa geser samping`);
  const wait = page.waitForEvent("download", { timeout: 120000 });
  const t0 = Date.now();
  await at("exv-download-board").click();
  await page.waitForFunction(() => /Menggambar papan \d+%/.test(document.querySelector("[data-testid=exv-download-note]")?.textContent ?? ""));
  ok(await at("exv-download").isDisabled(), `${size}: kemajuan menggambar papan terlihat`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: papan yang digambar tidak melebarkan halaman`);
  await (await wait).saveAs(join(work, `${size}.mp4`));
  await page.waitForSelector("[data-testid=exv-download-board][data-state=done]");
  ok(await at("exv-film").count() === 0, `${size}: bingkai tersembunyi dilepas lagi`);
  const n = sent.readUInt32BE(0), info = JSON.parse(sent.subarray(4, 4 + n));
  console.log(`  ${info.states.length} gambar, ${(sent.length / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} detik, ${info.width}x${info.height}`);
  ok(info.states.filter((s) => s.start < 16).map((s) => Math.round(s.start * 10) / 10).join() === "0,2,3,4,5.5,8,11,13".split(",").map((v) => (v === "0" ? 0 : Math.round((v - 0.05) * 10) / 10)).join(), `${size}: satu gambar untuk setiap tulisan yang muncul`);
  ok(info.states.filter((s) => s.start >= 16).length === 2, `${size}: papan soal dan jawabannya ikut digambar`);
  const done = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", film]));
  ok(done.streams.some((s) => s.codec_type === "audio") && Math.abs(done.format.duration - duration) < 0.3, `${size}: suara dan lamanya sama dengan aslinya`);
  ok(info.width === 1920 && info.height > 650, `${size}: ukuran papannya sama di semua perangkat (${info.width}x${info.height})`);
  if (SHOTS) {
    copyFileSync(film, `${SHOTS}/film-${size}.mp4`);
    for (const t of [1, 6, 14, 19]) execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(t), "-i", film, "-frames:v", "1", `${SHOTS}/film-${size}-${t}.png`]);
    await page.evaluate(() => { const v = document.querySelector("[data-testid=exv-review] video"); v.muted = true; v.currentTime = 14; return v.play(); });
    await page.waitForTimeout(1200);
    await page.locator("[data-testid=exv-review] .exp-screen").first().screenshot({ path: `${SHOTS}/pemutar-${size}-14.png` });
  }
  ok(!(await page.locator("body").innerText()).includes("explainer.video."), `${size}: semua teks punya terjemahan`);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.request.delete(`${api}/${seed.id}`);
  await ctx.close();
}
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
store.close();
