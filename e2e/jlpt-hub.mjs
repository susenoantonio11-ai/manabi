// E2E Persiapan & Simulasi Ujian JLPT (docs/105): kartu di /course membuka halaman baru, tampilan hub lama tidak ada lagi,
// video demo diputar di area pemandangan lalu kembali, angka kartu sama dengan API, tombol level membuka halaman level
// dengan enam modul, alamat lama ?level= dialihkan, tanpa teks merah, tata letak rata container di semua lebar.
// Butuh akun admin lokal. SHOTS=folder untuk menyimpan screenshot.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: SHOTS ? 2 : 1 });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
const id = (x) => page.locator(`[data-testid=${x}]:visible`);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const login = await page.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
ok(login.ok(), "login");

await page.goto(`${B}/course`);
await id("course-open-jlpt").click();
await page.waitForURL("**/course/jlpt");
await id("jlpt-hub").waitFor();
ok((await id("class-back").count()) === 1 && (await page.locator("h1:visible").innerText()) === "Persiapan & Simulasi Ujian JLPT", "tombol Kembali dan satu judul");
ok(!(await page.locator("[data-testid=jlpt-countdown], [data-testid=jlpt-aside], [data-testid=jlpt-overview]").count()), "tampilan hub lama sudah tidak ada");

// Angka kartu sama persis dengan API
const data = await (await page.request.get(`${B}/api/v1/jlpt/overview`)).json();
for (const c of data.levels) {
  await page.waitForFunction(([lv, n]) => document.querySelector(`[data-testid=jlpt-materials-${lv}]`)?.textContent === String(n), [c.level, c.materials]);
  ok((await id(`jlpt-questions-${c.level}`).innerText()) === String(c.questions), `N${c.level}: ${c.materials} materi, ${c.questions} latihan dari API`);
}
ok((await id("jlpt-features").locator("li").count()) === 6 && !/ujian resmi asli|Simulasi Ujian Resmi/.test(await id("jlpt-features").innerText()), "enam fitur, tidak disebut ujian resmi");

// Video: belum dimuat sebelum ditekan, diputar di area pemandangan, bisa ditutup, gagal = pesan
ok(!(await page.locator("[data-testid=jlpt-demo] video").count()), "video belum dimuat sebelum ditekan");
const area = await id("jlpt-demo").boundingBox();
await page.route("**/course/jlpt/demo.mp4", (r) => r.abort());
await id("jlpt-demo-play").click();
await page.getByText("Video belum bisa diputar").waitFor();
ok(await id("jlpt-demo-play").isVisible(), "video gagal: kembali ke pemandangan dengan pesan");
await page.unroute("**/course/jlpt/demo.mp4");
const h264 = await page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"'));
if (h264) {
  await id("jlpt-demo-play").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=jlpt-demo-video]")?.currentTime > 0.5);
  const v = await id("jlpt-demo-video").boundingBox();
  ok(Math.abs(v.width - area.width) < 1 && Math.abs(v.height - area.height) < 1, "video diputar di area pemandangan yang sama");
  if (SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/video.png` }); }
  await id("jlpt-demo-close").click();
  await id("jlpt-demo-play").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=jlpt-demo-video]")?.duration > 0);
  await page.evaluate(() => { const e = document.querySelector("[data-testid=jlpt-demo-video]"); e.currentTime = e.duration - 0.3; });
  await id("jlpt-demo-play").waitFor();
  ok(true, "selesai diputar: kembali ke pemandangan");
} else console.log("- Chromium ini tanpa H.264, pemutaran dilewati");

// Tata letak di semua lebar: rata container, tanpa geser samping, kartu sebaris sama tinggi, tanpa teks merah
const layout = async (name) => {
  for (const w of [1728, 1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll(".jlh")].find((e) => e.offsetParent), box = root.getBoundingClientRect();
      const wrap = document.querySelector(".lp-chrome .lp-wrap"), h = wrap.getBoundingClientRect(), css = getComputedStyle(wrap);
      const rows = {};
      for (const c of root.querySelectorAll(".jlh-level")) { const b = c.getBoundingClientRect(); (rows[Math.round(b.top)] ??= new Set()).add(Math.round(b.height)); }
      const red = [...root.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).filter((e) => { const m = getComputedStyle(e).color.match(/\d+/g).map(Number); return m[0] > 150 && m[1] < 90 && m[2] < 90; }).map((e) => e.textContent);
      const cut = [...root.querySelectorAll("h1, h2, h3, p, a, dt, dd, b")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 30));
      return { over: document.documentElement.scrollWidth - innerWidth, left: Math.round(box.left - h.left - parseFloat(css.paddingLeft)), right: Math.round(h.right - parseFloat(css.paddingRight) - box.right), uneven: Object.values(rows).some((s) => s.size > 1), red, cut };
    });
    ok(r.over <= 0 && !r.left && !r.right && !r.uneven && !r.red.length && !r.cut.length, `${name} ${w}px ${JSON.stringify(r)}`);
    if (SHOTS && [1440, 1024, 768, 390].includes(w)) await page.screenshot({ path: `${SHOTS}/${name}-${w}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
};
await layout("hub");

await id("jlpt-start-4").click();
await page.waitForURL("**/course/jlpt/n4");
await id("jlpt-level-page").waitFor();
const hrefs = await page.locator("[data-testid=jlpt-level-page] [data-testid^=jlpt-module-]").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
ok(hrefs.length === 6 && hrefs.every((h) => h.includes("level=4")), `enam modul N4: ${hrefs.join(" ")}`);
await layout("level");
await page.goto(`${B}/course/jlpt?level=3`);
ok(new URL(page.url()).pathname === "/course/jlpt/n3", "alamat lama ?level=3 dialihkan ke /course/jlpt/n3");
await id("jlpt-module-mock").click();
await page.waitForURL(/\/exam\/jlpt\?level=3/);
ok(true, "Mock Exam terbuka dengan level");
await page.goto(`${B}/course/jlpt`);
await id("jlpt-enter-exam-room").click();
await page.waitForURL("**/exam");
ok(true, "Masuk Smart Exam Room membuka /exam");
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
