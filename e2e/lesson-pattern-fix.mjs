// E2E docs/70: pola baru dari Add Material (JLPT dan JFT) dan perbaikan kalimat video HeyGen tanpa render ulang.
// Butuh AI_PROVIDER=mock dan satu video yang sudah diproses oleh explainer-video.mjs. Untuk perbaikan: server suara (TTS_URL) dan
//   CLIP=<mp4 pendek> HEARD=<json hasil dengar video asli> PYTHON=<python backend, ffmpeg + opencv terpasang>. SHOTS=<folder> menyimpan tangkapan layar.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, HEARD, CLIP, PYTHON = "python" } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
async function session(viewport) {
  const page = await (await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2 })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
}
const shot = async (page, name, sel) => {
  if (!SHOTS) return;
  await page.locator(sel).evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const admin = await session({ width: 1440, height: 900 });
const get = async (path) => (await admin.request.get(`${B}/api/v1${path}`)).json();
for (const g of await get("/grammar")) if (/^(～てもいいですか|～てはいけません|～てみてもいいですか)$/.test(g.pattern)) {
  for (const x of await get(`/admin/explainers?key=grammar:${g.id}`)) await admin.request.delete(`${B}/api/v1/admin/explainers/${x.id}`);
  for (const x of await get(`/admin/explainer-videos?key=grammar:${g.id}`)) await admin.request.delete(`${B}/api/v1/admin/explainer-videos/${x.id}`);
  await admin.request.delete(`${B}/api/v1/admin/explainers/patterns/${g.id}`);
}

// 1. Pola yang belum ada, ditulis dari kartu HeyGen, langsung bisa diproses di kedua kartu
await admin.goto(`${B}/course/add-material?section=explainer`);
await admin.waitForSelector("[data-testid=exv-program]");
ok(await admin.locator("[data-testid=exs-program]").count() === 1 && await admin.locator("[data-testid=exs-level]").count() === 1, "program dan level ada di kedua kartu");
await admin.selectOption("[data-testid=exv-level]", "4");
ok(await admin.locator("[data-testid=exs-level]").inputValue() === "4", "pilihan di satu kartu berlaku di kartu lain");
await shot(admin, "pola-1-pilihan-1440", "[data-testid=explainer-studio]");
await admin.fill("[data-testid=exv-new-pattern]", "～てもいいですか");
await admin.click("[data-testid=exv-new-manual]");
await admin.fill("[data-testid=exv-form-meaning_id]", "Bolehkah saya …?");
await admin.fill("[data-testid=exv-form-formation]", "Kata kerja bentuk て + もいいですか");
await admin.fill("[data-testid=exv-form-ja-0]", "ここで写真を撮ってもいいですか。");
await admin.fill("[data-testid=exv-form-id-0]", "Bolehkah saya mengambil foto di sini?");
await shot(admin, "pola-2-isi-1440", "[data-testid=exv-new]");
await admin.click("[data-testid=exv-form-save]");
await admin.waitForSelector("[data-testid=exv-source] b");
const key = await admin.locator("[data-testid=exs-grammar]").inputValue();
ok(key.startsWith("grammar:") && await admin.locator("[data-testid=exv-grammar]").inputValue() === key, "pola tersimpan dan terpilih di kedua kartu");
await admin.click("[data-testid=exv-way-upload]");
await admin.click("[data-testid=exv-write]");
await admin.waitForSelector("[data-testid=exv-script]");
const script = (await admin.locator("[data-testid=exv-script] textarea").evaluateAll((e) => e.map((x) => x.value))).join("");
ok(script.includes("てもいいですか") && script.includes("ここで写真を撮ってもいいですか"), "naskah HeyGen berisi pola dan contoh baru");
await shot(admin, "pola-3-naskah-1440", "[data-testid=exv-script]");
await admin.fill("[data-testid=exs-request]", "Jelaskan dengan situasi di kantor.");
await admin.click("[data-testid=exs-generate]");
await admin.waitForSelector("[data-testid=exs-approve]", { timeout: 30000 });
ok(true, "naskah AI dibuat dari pola baru");

// Video dipilih saat pola masih ditulis: tombol unggah menjelaskan yang kurang, lalu menyimpan pola dan mengunggah sekaligus
await admin.fill("[data-testid=exv-new-pattern]", "～てみてもいいですか");
await admin.click("[data-testid=exv-upload]");
ok((await admin.locator("[data-testid=exv-make-error]").innerText()).includes("berkas video"), "tanpa berkas: alasannya ditulis di dekat tombol");
await admin.setInputFiles("[data-testid=exv-file]", { name: "Cara Minta Izin てもいいですか_1080p.mp4", mimeType: "video/mp4", buffer: readFileSync(CLIP) });
ok(await admin.locator("[data-testid=exv-make-error]").count() === 0, "pesan hilang setelah berkas dipilih");
await shot(admin, "unggah-1-1440", "[data-testid=exv-new]");
await admin.click("[data-testid=exv-upload]");
await admin.waitForSelector("[data-testid=exv-review][data-status=processing]", { timeout: 60000 });
const made = (await get("/admin/explainer-videos")).find((v) => v.title === "～てみてもいいですか");
ok(made?.status === "processing" && await admin.locator("[data-testid=exv-grammar]").inputValue() === made.key, "cukup nama pola dan berkas: pola tersimpan dan video terunggah dengan satu tombol");
ok(await admin.locator("[data-testid=exv-make-error]").count() === 0, "tanpa pesan kesalahan");
const said = ["Halo semuanya, saya Manabi Sensei.", "Hari ini kita belajar pola てみてもいいですか.", "Artinya bolehkah saya mencoba.", "Contoh pertama.", "着てみてもいいですか。", "Kesimpulannya, pakai pola ini untuk meminta izin."];
writeFileSync(`${tmpdir()}/heard-new.json`, JSON.stringify(said.map((text, i) => ({ start: i * 0.8, end: i * 0.8 + 0.7, text }))));
console.log(execFileSync(PYTHON, ["-m", "scripts.process_explainer_video", made.id, `${tmpdir()}/heard-new.json`], { cwd: new URL("../backend", import.meta.url).pathname }).toString().trim());
await admin.waitForSelector("[data-testid=exv-material][data-state=auto]", { timeout: 20000 });
const auto = await get(`/admin/explainer-videos/${made.id}`);
ok(auto.captions.map((c) => c.text).join("|") === said.join("|") && auto.source.meaning.id, "papan terisi dari ucapan video dan materi pola terisi otomatis");
await shot(admin, "unggah-2-terisi-1440", "[data-testid=exv-review]");
await admin.click("[data-testid=exv-approve]");
await admin.waitForSelector("[data-testid=exv-review][data-status=approved]");
await admin.goto(`${B}/grammar/learn?level=4&point=${made.key.slice(8)}`);
await admin.click("[data-testid=virtual-class-enter]");
await admin.waitForSelector("[data-testid=smart-board-note]");
const parts = await admin.locator("[data-testid^=smart-board-part-]").count();
let board = "";
for (let i = 1; i <= parts; i++) {
  await admin.click(`[data-testid=smart-board-part-${i}]`);
  await admin.waitForTimeout(150);
  board += await admin.locator("[data-testid=smart-board]").evaluate((e) => { const c = e.cloneNode(true); c.querySelectorAll("rt").forEach((r) => r.remove()); return c.textContent; });
}
ok(said.every((t) => board.includes(t)), `Smartboard menampilkan semua ucapan video (${parts} bagian)`);
await shot(admin, "unggah-3-smartboard-1440", "[data-testid=virtual-chalkboard]");
await admin.goto(`${B}/course/add-material?section=explainer`);
await admin.waitForSelector("[data-testid=exs-program]");

// 2. Pola yang sudah ada langsung dipilih, untuk JFT ikut masuk kelas Grammar JFT
await admin.selectOption("[data-testid=exs-program]", "jft");
await admin.waitForFunction(() => document.querySelector("[data-testid=exs-grammar]").options.length === 1);
await admin.fill("[data-testid=exs-new-pattern]", "てもいいですか");
await admin.click("[data-testid=exs-new-ai]");
await admin.waitForFunction((k) => document.querySelector("[data-testid=exs-grammar]").value === k, key);
ok(true, "pola yang sudah ada langsung terpilih tanpa duplikat");
await admin.fill("[data-testid=exs-new-pattern]", "～てはいけません");
await admin.fill("[data-testid=exs-new-request]", "Contoh tentang aturan di tempat kerja.");
await admin.click("[data-testid=exs-new-ai]");
await admin.waitForSelector("[data-testid=exs-form], [data-testid=exs-new-error]", { timeout: 30000 });
ok(await admin.locator("[data-testid=exs-form]").count() === 1, "AI mengisi materi pola baru sesuai perintah");
await admin.goto(`${B}/course/jft/grammar?lesson=${key.slice(8)}`);
await admin.waitForSelector("text=ここで写真を撮ってもいいですか");
ok(await fits(admin), "pola tambahan tampil di kelas Grammar JFT");
await admin.waitForTimeout(500);
if (SHOTS) await admin.screenshot({ path: `${SHOTS}/pola-4-jft-1440.png` });

const phone = await session({ width: 390, height: 844 });
await phone.goto(`${B}/course/add-material?section=explainer`);
await phone.waitForSelector("[data-testid=exv-program]");
await phone.fill("[data-testid=exv-new-pattern]", "～てみる");
await phone.click("[data-testid=exv-new-manual]");
await phone.waitForSelector("[data-testid=exv-form]");
ok(await fits(phone), "390: tidak ada geser samping di form pola");
await shot(phone, "pola-5-390", "[data-testid=exv-new]");

// 3. Perbaiki kalimat di video yang sudah jadi
if (!HEARD) { console.log("HEARD tidak diisi, berhenti sebelum perbaikan video"); await browser.close(); process.exit(0); }
const g = (await get("/grammar")).find((x) => x.pattern.includes("にほかならない"));
const vkey = `grammar:${g.id}`;
for (const v of await get(`/admin/explainer-videos?key=${vkey}`)) if (v.fixed) await admin.request.delete(`${B}/api/v1/admin/explainer-videos/${v.id}`);
const old = (await get(`/admin/explainer-videos?key=${vkey}`)).find((v) => v.status === "approved");
const url = `${B}/course/add-material?section=explainer&explain=${encodeURIComponent(vkey)}`;
await admin.goto(url);
await admin.locator("[data-testid=exv-items] button", { has: admin.locator("[data-status=approved]"), hasText: "にほかならない" }).first().click();
await admin.waitForSelector("[data-testid=exv-fix]");
const before = await get(`/admin/explainer-videos/${old.id}`);
const n = before.captions.findIndex((c) => c.text.includes("努力の結果にほかならない"));
await admin.click(`[data-testid=exf-pick-${n}]`);
const right = "彼が合格したのは、毎日の努力の結果にほかならない。";
await admin.fill(`[data-testid=exf-text-${n}]`, right);
const heard = admin.waitForResponse((r) => r.url().endsWith("/explainer-videos/voice"));
await admin.click(`[data-testid=exf-try-${n}]`);
ok((await heard).ok(), "suara baru bisa didengar sebelum dipakai");
const cut = n + 1;
await admin.click(`[data-testid=exf-pick-${cut}]`);
await admin.check(`[data-testid=exf-cut-${cut}]`);
await admin.click("[data-testid=exf-pick-0]");
ok(await admin.locator("[data-testid=exf-cut-0]").isDisabled(), "opening tidak bisa dipotong");
await admin.click("[data-testid=exf-pick-0]");
await admin.locator(`[data-testid=exf-pick-${n}]`).evaluate((e) => { const l = e.closest("ol"); l.scrollTop = e.closest("li").offsetTop - l.offsetTop - 60; });
await shot(admin, "perbaiki-1-1440", "[data-testid=exv-fix]");
await admin.click("[data-testid=exf-apply]");
await admin.waitForSelector("[data-testid=exv-review][data-status=processing]", { timeout: 60000 });
const fixed = (await get(`/admin/explainer-videos?key=${vkey}`)).find((v) => v.fixed);
ok(fixed.fixed === 2 && (await get(`/admin/explainer-videos/${old.id}`)).status === "approved", "versi baru dibuat, video lama tetap tayang");
const c = before.captions[cut], gone = before.captions[cut + 1].start - c.start - 0.5;
const seg = JSON.parse(readFileSync(HEARD, "utf8")).filter((s) => !s.text.includes("続けることで"))
  .map((s) => (s.start > c.start + 1 ? { ...s, start: s.start - gone, end: s.end - gone } : s.text.includes("努力の結果にほかならない") ? { ...s, text: right } : s));
writeFileSync(`${tmpdir()}/heard-fix.json`, JSON.stringify(seg));
console.log(execFileSync(PYTHON, ["-m", "scripts.process_explainer_video", fixed.id, `${tmpdir()}/heard-fix.json`], { cwd: new URL("../backend", import.meta.url).pathname }).toString().trim());
const after = await get(`/admin/explainer-videos/${fixed.id}`);
ok(after.status === "review" && after.captions.some((c) => c.text === right) && after.captions.length === before.captions.length - 1, `kalimat diganti dan dipotong (${before.duration} -> ${after.duration} detik)`);
await admin.goto(url);
await admin.waitForSelector("[data-testid=exv-fixed]");
await admin.locator("[data-testid=exv-items] button", { has: admin.locator("[data-testid=exv-fixed]") }).click();
await admin.waitForSelector(".exp-figure[data-shown=true]", { state: "attached", timeout: 30000 });
ok(after.match.every((m) => m.score === null || m.score >= 75), `ucapan dan papan tetap cocok (${after.match.map((m) => m.score).join(", ")}%)`);
ok(await admin.locator(`[data-testid=exv-editor] textarea`).evaluateAll((e, t) => e.some((x) => x.value === t), right), "papan memakai kalimat yang benar");
await shot(admin, "perbaiki-2-hasil-1440", "[data-testid=exv-review]");
await phone.goto(url);
await phone.locator("[data-testid=exv-items] button", { has: phone.locator("[data-status=approved]"), hasText: "にほかならない" }).first().click();
await phone.waitForSelector("[data-testid=exv-fix]");
await phone.click("[data-testid=exf-pick-1]");
ok(await fits(phone), "390: tidak ada geser samping di perbaikan video");
await shot(phone, "perbaiki-3-390", "[data-testid=exv-fix]");
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
