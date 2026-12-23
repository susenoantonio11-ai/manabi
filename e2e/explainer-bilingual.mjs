// E2E docs/73: video HeyGen dua bahasa (Indonesia + Jepang), foto Sensei baru, latar putih hilang, salam penutup diperbaiki.
// Butuh AI_PROVIDER=mock, TTS_URL, VIDEO=<mp4 latar putih dengan ucapan campuran>, PYTHON=<python backend dengan faster-whisper,
// onnxruntime, opencv, ffmpeg>. SHOTS=<folder> menyimpan tangkapan layar.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, VIDEO, PYTHON = "python" } = process.env;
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
const work = (id) => console.log(execFileSync(PYTHON, ["-m", "scripts.process_explainer_video", id], { cwd: new URL("../backend", import.meta.url).pathname, maxBuffer: 1e8 }).toString().trim());
const shot = async (name, sel) => {
  if (!SHOTS) return;
  await page.locator(sel).first().evaluate((e) => { e.style.scrollMarginTop = "110px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const NAME = "～てもいいですか（E2E）";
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
await page.click("[data-testid=exv-upload]");
await page.waitForSelector("[data-testid=exv-review][data-status=processing]", { timeout: 60000 });
const { id } = (await get("/admin/explainer-videos")).find((v) => v.title === NAME);
work(id);
await page.waitForSelector("[data-testid=exv-review][data-status=review]", { timeout: 30000 });
const x = await get(`/admin/explainer-videos/${id}`);
for (const c of x.captions) console.log("   ", c.start, c.text);
const said = x.captions.map((c) => c.text).join(" ");
ok(/meminta izin/.test(said) && /ここに座ってもいいですか/.test(said) && /Artinya, bolehkah saya duduk/.test(said), "papan menulis kalimat Indonesia dan Jepang dalam bahasa aslinya");
ok(x.match.every((m) => m.score === null || m.score >= 75) && !x.issues.some((i) => i.level === "error"), "ucapan dan papan cocok di semua bagian");
ok(x.keyed && x.scenes.at(-1).kind === "closing", "latar putih dihapus dan bagian penutup dikenali");
const photo = await page.locator("[data-testid=explainer-sensei] img").evaluate((i) => i.currentSrc);
ok(photo.includes("presenter-v2"), "sebelum diputar tampil foto Sensei yang baru");
await shot("dua-bahasa-1-sebelum-putar-1440", "[data-testid=exv-review] .exp-screen");
await page.click("[data-testid=explainer-start]");
await page.waitForFunction(() => document.querySelector(".exp-figure")?.getAttribute("data-shown") === "true");
await page.waitForTimeout(6500);
await shot("dua-bahasa-2-diputar-1440", "[data-testid=exv-review] .exp-screen");
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
await shot("dua-bahasa-3-diputar-390", "[data-testid=exv-review] .exp-screen");
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "tanpa geser samping di 390");
await page.setViewportSize({ width: 1440, height: 900 });

await page.click("[data-testid=exf-closing]");
await page.waitForSelector("[data-testid=exv-review][data-status=processing]", { timeout: 30000 });
const fixed = (await get("/admin/explainer-videos")).find((v) => v.title === NAME && v.id !== id);
work(fixed.id);
await page.waitForSelector("[data-testid=exv-review][data-status=review]", { timeout: 30000 });
const y = await get(`/admin/explainer-videos/${fixed.id}`);
const end = y.captions.slice(-2).map((c) => c.text);
ok(end.join("") === "今日は最後までよく頑張りましたね！また次の授業で会いましょう！", "penutup menjadi salam resmi tanpa pengulangan");
ok(y.captions.length === x.captions.length && (await get(`/admin/explainer-videos/${id}`)).status === "review", "bagian lain dan video lama tidak berubah");
await shot("dua-bahasa-4-penutup-1440", "[data-testid=exv-fix]");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
