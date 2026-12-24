// E2E docs/89: AI assistant for smartboard. Unggah video saja, AI menulis papan dari ucapannya, tanpa berkas materi.
// Butuh AI_PROVIDER=mock, VIDEO=<mp4>, HEARD=<json ucapan pola ～てもいいですか, pengganti faster-whisper>, PYTHON=<python backend dengan
// opencv, onnxruntime, ffmpeg>. SHOTS=<folder> menyimpan tangkapan layar.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, VIDEO, HEARD, PYTHON = "python" } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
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
const card = (state) => page.waitForSelector(`[data-testid=exa-card][data-status=${state}]`, { timeout: 60000 });
const board = () => page.locator("[data-testid=exv-review] .exb-sheet").innerText();
const flat = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const NAME = "～てもいいですか（E2E AI）";
for (const g of await get("/grammar")) if (g.pattern === NAME) {
  for (const x of await get(`/admin/explainer-videos?key=grammar:${g.id}`)) await page.request.delete(`${B}/api/v1/admin/explainer-videos/${x.id}`);
  await page.request.delete(`${B}/api/v1/admin/explainers/patterns/${g.id}`);
}

await page.goto(`${B}/course/add-material?section=explainer`);
await page.waitForSelector("[data-testid=exv-program]");
await page.selectOption("[data-testid=exv-level]", "4");
await page.fill("[data-testid=exv-new-pattern]", NAME);
await page.click("[data-testid=exv-way-upload]");
ok(await page.getAttribute("[data-testid=exv-writer-ai]", "aria-pressed") === "true" && await page.locator("[data-testid=exv-material-file]").count() === 0, "AI assistant menjadi pilihan pertama, tanpa berkas materi");
await page.click("[data-testid=exv-writer-file]");
ok(await page.locator("[data-testid=exv-material-file]").isVisible(), "cara lama dengan berkas materi tetap ada");
ok((await page.textContent("[data-testid=exv-write]")).trim() === "Tulis naskah per bagian", "tombol naskah lama tetap bernama benar");
await page.click("[data-testid=exv-writer-ai]");
await page.setInputFiles("[data-testid=exv-file]", { name: "video.mp4", mimeType: "video/mp4", buffer: readFileSync(VIDEO) });
await shot("ai-1-unggah-1440", "[data-testid=exv-make]");
await page.click("[data-testid=exv-upload]");
await page.waitForSelector("[data-testid=exv-review][data-status=processing]", { timeout: 60000 });
await card("wait");
const { id } = (await get("/admin/explainer-videos")).find((v) => v.title === NAME);
work(id);
await page.waitForSelector("[data-testid=exv-review][data-status=review]", { timeout: 30000 });
await card("ready");
let x = await get(`/admin/explainer-videos/${id}`);
for (const c of x.captions) console.log("   ", c.start, c.note ? `[${c.role} ${c.ai}]` : "", c.text);
const lines = x.captions.filter((c) => c.role && c.role !== "art");
ok(["meaning", "text", "when", "form", "group", "change", "example"].every((r) => lines.some((c) => c.role === r)) && lines.every((c) => c.ai), "papan berisi arti, kegunaan, kapan dipakai, rumus, perubahan kata kerja, dan contoh");
ok(lines.some((c) => c.role === "quiz" && c.text.includes("＿＿")) && lines.some((c) => c.role === "key") && x.captions.some((c) => c.art), "contoh terakhir menjadi soal latihan, dan ada sketsanya (docs/100)");
ok(lines.find((c) => c.role === "change").ai === "said" && lines.find((c) => c.role === "meaning").ai === "added", "perubahan yang terdengar dan baris tambahan AI dibedakan");
ok(!/teman-teman|こんにちは|授業/.test(lines.map((c) => c.text).join()) && x.captions.some((c) => /teman-teman/.test(c.text)), "sapaan dan interaksi tidak ditulis, ucapannya tetap utuh");
ok(await page.locator("[data-testid=exa-skipped]").count() === 1, "contoh yang tidak terdengar dilaporkan, tidak ditulis");
ok(x.match.every((m) => m.score === null || m.score >= 75) && !x.issues.some((i) => i.level === "error"), "papan bisa langsung disetujui setelah diperiksa");
await shot("ai-2-kartu-1440", "[data-testid=exa-card]");
await shot("ai-3-papan-1440", "[data-testid=exv-review] .exp-screen");

const ex = lines.find((c) => c.role === "example");
await page.click("[data-testid=explainer-start]");
await page.waitForFunction(() => document.querySelector("[data-testid=explainer-video-player]")?.getAttribute("data-playing") === "true");
await page.waitForFunction((t) => [...document.querySelectorAll(".exb-sheet .exb-show.is-on")].some((e) => e.textContent.replace(/\s/g, "").includes(t)), "座", { timeout: 60000 });
const at = Number(await page.locator("[data-testid=explainer-video-player]").getAttribute("data-time"));
ok(at >= ex.start - 0.3 && at < ex.start + 4, `contoh muncul saat dibahas (${at} dtk, ucapan mulai ${ex.start} dtk)`);
await page.click("[data-testid=explainer-video-player] button[aria-label=Jeda]").catch(() => undefined);
for (const [w, h] of [[390, 844], [768, 1024]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(600);
  ok(await flat(), `tanpa geser samping di ${w}`);
  if (w === 390) { await shot("ai-4-papan-390", "[data-testid=exv-review] .exp-screen"); await shot("ai-5-kartu-390", "[data-testid=exa-card]"); }
}
await page.setViewportSize({ width: 1440, height: 900 });

// Tulisan AI bisa diklik dan diubah langsung di papan (docs/88)
await page.click("[data-testid=exw-open]");
await page.locator("[data-testid=exv-review] .exb-mean .exb-show").first().click();
await page.waitForSelector("[data-testid=exw-place]");
ok(await page.inputValue("[data-testid=exw-place]") === "meaning", "arti dari AI bisa dipilih dan diubah langsung di papan");
await page.click("[data-testid=exw-close]");

// Tulisan AI bisa diedit seperti papan lain, tanda AI-nya ikut tersimpan
const n = x.captions.findIndex((c) => c.role === "meaning");
await page.fill(`[data-testid=exv-line-${n}]`, "Bolehkah saya ...?");
ok(await page.locator("[data-testid=exa-write]").isDisabled(), "AI tidak menimpa perubahan yang belum disimpan");
await page.click("[data-testid=exv-save-publish]");
await page.waitForSelector("[data-testid=exv-review][data-status=approved]");
x = await get(`/admin/explainer-videos/${id}`);
ok(x.captions.some((c) => c.role === "meaning" && c.text === "Bolehkah saya ...?" && c.ai === "added"), "suntingan guru tersimpan dan video tayang");

// Video tayang: AI hanya mengusulkan
await page.fill("[data-testid=exa-request]", "Lebih ringkas");
await page.click("[data-testid=exa-write]");
await page.waitForSelector("[data-testid=exa-proposal]", { timeout: 30000 });
ok(/MOCK/.test(await board()) && !(await get(`/admin/explainer-videos/${id}`)).captions.some((c) => /MOCK/.test(c.text)), "usulan AI terbuka di pratinjau, papan siswa belum berubah");
await page.click("[data-testid=exa-undo]");
await page.click("[data-testid=exa-undo]");
await page.waitForSelector("[data-testid=exa-proposal]", { state: "detached" });
ok(/Bolehkah saya/.test(await board()), "usulan bisa dibuang");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
