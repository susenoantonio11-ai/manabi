// E2E JLPT Hub (docs/46): kartu JLPT di /course membuka /course/jlpt, countdown dari kalender pilihan pengguna (tanpa
// tanggal: belum diatur), Target Saya bisa diisi, ganti level N5-N1 mengubah konteks + tautan modul membawa ?level, panel Roadmap
// bisa disembunyikan dan konten melebar, ikon resmi Manabi Sensei, tanpa teks merah.
// Butuh akun admin (lolos gerbang Student Portal). SHOTS=folder untuk menyimpan screenshot.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const SHOTS = process.env.SHOTS || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: SHOTS ? 2 : 1 });
await ctx.addInitScript(() => window.localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

await page.goto(`${B}/course`);
await page.click("[data-testid=course-open-jlpt]:visible");
await page.waitForURL("**/course/jlpt");
await page.waitForSelector("[data-testid=jlpt-countdown]:visible");
ok(await page.locator("[data-testid=class-back]:visible").isVisible(), "tombol Back");
const status = await page.locator("[data-testid=jlpt-countdown]").getAttribute("data-status");
ok(["unset", "upcoming", "past", "today"].includes(status), `status countdown ${status}`);
if (status === "unset") ok((await page.locator("[data-testid=jlpt-exam-date]").count()) === 0 &&
  (await page.locator("[data-testid=jlpt-countdown] h2").innerText()).includes("belum diatur"), "tanpa tanggal: belum diatur");
const body = await page.locator("[data-testid=jlpt-hub]").innerText();
ok(!body.includes("4 Juli 2027") && !body.includes("72%"), "angka contoh mockup tidak dipakai");
ok(await page.locator("[data-testid=jlpt-sensei] img[src*=manabi-sensei-holding-book-icon]").count() === 1, "ikon resmi Manabi Sensei");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jlpt-awal.png`, fullPage: true });

// Kalender: tombol membuka date picker, tanggal bebas dipilih pengguna dan langsung tersimpan
ok(await page.locator("[data-testid=jlpt-set-date]").isVisible(), "tombol Pilih Tanggal Ujian");
const d = new Date(Date.now() + 30 * 86400000);
const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
await page.locator("[data-testid=jlpt-date-picker]").fill(iso);
await page.waitForSelector("[data-testid=jlpt-countdown][data-status=upcoming]");
ok((await page.locator("[data-testid=jlpt-set-date]").innerText()).includes("Ubah Tanggal"), "tombol berubah jadi Ubah Tanggal");
// Target Saya: level
await page.click("[data-testid=jlpt-edit-target]");
await page.selectOption("[data-testid=jlpt-target-level-input]", "2");
await page.click("[data-testid=jlpt-target-save]");
await page.waitForFunction(() => document.querySelector("[data-testid=jlpt-target-level]")?.textContent === "N2");
ok((await page.locator("[data-testid=jlpt-target-level]").innerText()) === "N2", "target level N2 tersimpan");
ok(/30 Hari Lagi/.test(await page.locator("[data-testid=jlpt-countdown] h2").innerText()), "countdown 30 hari");
ok((await page.locator("[data-testid=jlpt-level-2]").getAttribute("aria-checked")) === "true", "level aktif ikut target");

// Ganti level
await page.click("[data-testid=jlpt-level-4]");
await page.waitForURL(/level=4/);
await page.waitForFunction(() => document.querySelector("[data-testid=jlpt-module-kanji]")?.getAttribute("href")?.includes("level=4"));
const hrefs = await page.locator("[data-testid^=jlpt-module-]").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
ok(hrefs.length === 6 && hrefs.every((h) => h.includes("level=4")), `6 modul membawa level: ${hrefs.join(" ")}`);
ok((await page.locator("[data-testid=jlpt-modules] h2").innerText()).includes("N4"), "judul modul N4");

// Roadmap hide/unhide
const w0 = await page.locator(".jlpt-primary").boundingBox();
await page.click("[data-testid=jlpt-aside-hide]");
ok(!(await page.locator("[data-testid=jlpt-aside]").count()), "roadmap disembunyikan");
const w1 = await page.locator(".jlpt-primary").boundingBox();
ok(w1.width > w0.width + 200, `konten melebar ${Math.round(w0.width)} -> ${Math.round(w1.width)}`);
await page.click("[data-testid=jlpt-aside-show]");
ok(await page.locator("[data-testid=jlpt-aside]").isVisible(), "roadmap tampil lagi");

ok((await page.locator("[data-testid=jlpt-admin-sessions]").count()) === 0, "tidak ada jadwal admin");

const red = await page.evaluate(() => {
  const bad = [];
  for (const el of document.querySelectorAll("main *")) {
    if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
    if (r > 150 && g < 90 && b < 90) bad.push(el.textContent.trim().slice(0, 30));
  }
  return bad;
});
ok(red.length === 0, `tanpa teks merah ${red.join(" | ")}`);
await page.click("[data-testid=jlpt-module-mock]");
await page.waitForURL(/\/exam\?.*type=jlpt.*level=4/);
ok(true, "Mock Exam terbuka dengan level");
if (SHOTS) {
  await page.goto(`${B}/course/jlpt?level=2`);
  await page.waitForSelector("[data-testid=jlpt-countdown]:visible");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/jlpt-desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/jlpt-mobile.png`, fullPage: true });
}
// Kembalikan setelan demo
await page.request.patch(`${B}/api/v1/users/me/settings`, { data: { target_jlpt_level: null, target_exam_date: null } });
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
