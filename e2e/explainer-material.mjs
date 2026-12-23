// E2E docs/75: berkas materi untuk papan video HeyGen. Unggah video + materi, papan tersusun dari materi pada detik ucapannya.
// Butuh AI_PROVIDER=mock, VIDEO=<mp4 ucapan campuran, sama dengan explainer-bilingual>, MATERIAL=<pdf/docx/...>, PHOTO=<foto materi, opsional>,
// PYTHON=<python backend dengan faster-whisper, opencv, onnxruntime, ffmpeg>. SHOTS=<folder> menyimpan tangkapan layar.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, VIDEO, MATERIAL, PHOTO, HEARD, PYTHON = "python" } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("[data-testid=auth-submit]");
await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const get = async (path) => (await page.request.get(`${B}/api/v1${path}`)).json();
const work = (id) => console.log(execFileSync(PYTHON, ["-m", "scripts.process_explainer_video", id, ...(HEARD ? [HEARD] : [])], { cwd: new URL("../backend", import.meta.url).pathname, maxBuffer: 1e8 }).toString().trim());
const shot = async (name, sel) => {
  if (!SHOTS) return;
  await page.locator(sel).first().evaluate((e) => { e.style.scrollMarginTop = "110px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const card = (state) => page.waitForSelector(`[data-testid=exb-card][data-status=${state}]`, { timeout: 60000 });
const NAME = "～てもいいですか（E2E materi）";
for (const g of await get("/grammar")) if (g.pattern === NAME) {
  for (const x of await get(`/admin/explainer-videos?key=grammar:${g.id}`)) await page.request.delete(`${B}/api/v1/admin/explainer-videos/${x.id}`);
  await page.request.delete(`${B}/api/v1/admin/explainers/patterns/${g.id}`);
}

await page.goto(`${B}/course/add-material?section=explainer`);
await page.waitForSelector("[data-testid=exv-program]");
await page.selectOption("[data-testid=exv-level]", "4");
await page.fill("[data-testid=exv-new-pattern]", NAME);
await page.click("[data-testid=exv-way-upload]");
await page.click("[data-testid=exv-writer-file]");
await page.setInputFiles("[data-testid=exv-file]", { name: "video.mp4", mimeType: "video/mp4", buffer: readFileSync(VIDEO) });
await page.setInputFiles("[data-testid=exv-material-file]", MATERIAL);
await shot("materi-1-unggah-1440", "[data-testid=exv-make]");
await page.click("[data-testid=exv-upload]");
await page.waitForSelector("[data-testid=exv-review][data-status=processing]", { timeout: 60000 });
await card("ready");
ok(true, "materi terbaca sementara video masih diproses");
const { id } = (await get("/admin/explainer-videos")).find((v) => v.title === NAME);
work(id);
await page.waitForSelector("[data-testid=exv-review][data-status=review]", { timeout: 30000 });
await page.waitForSelector("[data-testid=exb-card][data-ai=done]", { timeout: 30000 });
let x = await get(`/admin/explainer-videos/${id}`);
for (const c of x.captions) console.log("   ", c.start, c.note ? "[catatan]" : "", c.text);
for (const l of x.board.lines) console.log("   -", l.state, l.text);
const state = (t) => x.board.lines.find((l) => l.text.includes(t))?.state;
ok(["same", "fixed"].includes(state("ここに座ってもいいですか")) && ["same", "fixed"].includes(state("Bolehkah saya mengambil foto")), "kalimat materi yang diucapkan tertulis di papan");
ok(state("窓を開けても") === "missing" && !x.captions.some((c) => c.text.includes("窓")), "baris yang tidak diucapkan tidak ditulis diam-diam, tetapi dilaporkan");
ok(x.captions.some((c) => c.note && c.text.includes("tidak dipakai untuk memerintah")), "baris yang dibahas dengan kata lain menjadi catatan");
ok(x.match.every((m) => m.score === null || m.score >= 75) && !x.issues.some((i) => i.level === "error"), "ucapan dan papan tetap cocok di semua bagian");
await shot("materi-2-laporan-1440", "[data-testid=exb-card]");

const note = x.captions.find((c) => c.note);
await page.click("[data-testid=explainer-start]");
await page.waitForFunction(() => document.querySelector(".exp-figure")?.getAttribute("data-shown") === "true");
await page.waitForFunction((t) => [...document.querySelectorAll(".exb-sheet .exb-show.is-on")].some((e) => e.textContent.replace(/\s/g, "").includes(t.replace(/\s/g, "").slice(0, 8))), note.text, { timeout: 60000 });
const at = Number(await page.locator("[data-testid=explainer-video-player]").getAttribute("data-time"));
ok(at >= note.start - 0.3 && at < note.start + 4, `catatan muncul saat dibahas (${at} dtk, ucapan mulai ${note.start} dtk)`);
await page.click("[data-testid=explainer-video-player] button[aria-label=Jeda]").catch(() => undefined);
const covered = () => page.evaluate(() => {
  const b = document.querySelector("[data-testid=exv-review] .exb");
  const r = b.getBoundingClientRect(), pad = parseFloat(getComputedStyle(b).paddingBottom);
  return [...b.querySelectorAll(".exb-sheet .exb-show.is-on")].filter((e) => e.getBoundingClientRect().bottom > r.bottom - pad + 1).map((e) => e.textContent);
});
await page.waitForTimeout(900);
ok((await covered()).length === 0, "tulisan papan tidak tertutup di komputer");
await shot("materi-3-papan-1440", "[data-testid=exv-review] .exp-screen");
for (const [w, h] of [[390, 844], [768, 1024]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(600);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `tanpa geser samping di ${w}`);
  ok((await covered()).length === 0, `tulisan papan tidak tertutup di ${w}`);
  if (w === 390) { await shot("materi-4-papan-390", "[data-testid=exv-review] .exp-screen"); await shot("materi-5-laporan-390", "[data-testid=exb-card]"); }
}
await page.setViewportSize({ width: 1440, height: 900 });

// Baris yang belum cocok bisa ditulis satu ketukan, lalu disimpan
await page.locator("[data-testid=exb-line][data-state=missing] [data-testid=exb-note]").first().click();
await page.click("[data-testid=exv-save]");
await page.waitForFunction(() => document.querySelector("[data-testid=exv-save]")?.disabled);
ok((await get(`/admin/explainer-videos/${id}`)).captions.filter((c) => c.note).length === x.captions.filter((c) => c.note).length + 1, "baris lain ditulis sebagai catatan lewat satu tombol");

if (PHOTO) { // foto materi untuk video yang sudah tayang: papan tidak berubah sebelum disimpan
  await page.click("[data-testid=exv-approve]");
  await page.waitForSelector("[data-testid=exv-review][data-status=approved]");
  const live = (await get(`/admin/explainer-videos/${id}`)).captions;
  await page.setInputFiles("[data-testid=exb-file]", PHOTO);
  await page.click("[data-testid=exb-upload]");
  await page.waitForSelector("[data-testid=exb-proposal]", { timeout: 90000 });
  x = await get(`/admin/explainer-videos/${id}`);
  ok(JSON.stringify(x.captions) === JSON.stringify(live) && x.board.filename.match(/\.(jpe?g|png)$/), "foto terbaca, video tayang belum berubah");
  await page.click("[data-testid=exv-save]");
  await page.waitForSelector("[data-testid=exb-proposal]", { state: "detached" });
  ok((await get(`/admin/explainer-videos/${id}`)).status === "approved", "papan baru tersimpan dan video tetap tayang");
}
await page.setInputFiles("[data-testid=exb-file]", { name: "suara.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("ID3" + "x".repeat(400)) });
await page.click("[data-testid=exb-upload]");
await card("failed");
ok(/audio atau video/.test(await page.textContent("[data-testid=exb-error]")), "berkas yang tidak bisa dibaca menampilkan alasannya");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
