// E2E Choukai Learning (docs/54, paket MANABI_Choukai_Learning_Package): pusat listening praktis dengan enam kategori,
// tab Ringkasan/Materi/Progres/Riwayat, level, rekomendasi, progres, lanjutkan belajar, aktivitas terbaru. Listening JLPT
// tidak tampil di sini (pindah ke /course/jlpt/choukai). Data nyata: butuh minimal satu paket listening dipublish yang
// memuat "Daily Conversation" di metadata dan satu paket JLPT tanpa kategori. Akun admin (gerbang Student Portal).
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
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");
const shot = async (p, name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

// Halaman program (docs/116): pintu ke Choukai Learning dan paket JLPT
await page.goto(`${B}/practice/choukai`);
await page.waitForSelector("[data-testid=choukai-hub]");
ok(await page.locator("[data-testid=choukai-open-learning]").isVisible(), "halaman program: tautan Choukai Learning");
ok(await page.locator("[data-testid=choukai-hub-jlpt-packages]").isVisible(), "hub: tautan paket listening JLPT");

// Ringkasan
await page.goto(`${B}/practice/choukai/learning`);
await page.waitForSelector("[data-testid=choukai-learning]");
ok(await page.locator(".mnb-scene").count() === 1, "banner pemandangan tetap (SceneBanner)");
ok((await page.locator(".mnb-scene").innerText()).includes("Choukai Learning"), "judul Choukai Learning di banner");
ok(await page.locator("[data-testid=ckl-intro]").isVisible(), "kartu Listen, Understand, and Communicate");
ok(await page.locator("[data-testid^=ckl-cat-]").count() === 6, "enam kategori");
ok(await page.locator("[data-testid^=ckl-stage-]").count() === 4, "empat level");
await page.waitForSelector("[data-testid=ckl-material]");
const recText = await page.locator("[data-testid=ckl-recs]").innerText();
ok(!/JLPT|2015/.test(recText), "rekomendasi tanpa paket JLPT");
ok((await page.locator("[data-testid=ckl-cat-daily]").innerText()).includes("1"), "jumlah materi Daily Conversation nyata");
ok(await page.locator("[data-testid=ckl-progress]").isVisible(), "kartu Progres Choukai");
ok(await page.locator("[data-testid=ckl-intro-course-link]").getAttribute("href") === "/course/introduce-to-japanese", "tautan ke kursus Introduce to Japanese");
await page.waitForTimeout(600);
await shot(page, "learning-overview-d");

// Kategori -> tab Materi tersaring
await page.click("[data-testid=ckl-cat-workplace]");
await page.waitForURL("**tab=materials**cat=workplace**");
ok(await page.locator("[data-testid=ckl-filter-empty]").isVisible(), "kategori tanpa materi = status kosong jujur");
await page.selectOption("[data-testid=ckl-filter-cat]", "");
await page.waitForSelector("[data-testid=ckl-material]");
ok(await page.locator("[data-testid=ckl-material]").count() === 2, "tab Materi: dua materi praktis, paket JLPT tidak ikut");
await page.fill("[data-testid=ckl-search]", "レストラン");
ok(await page.locator("[data-testid=ckl-material]").count() === 1, "cari materi");
await page.fill("[data-testid=ckl-search]", "");
await shot(page, "learning-materials-d");

// Buka kelas -> Learning Mode tersimpan -> Lanjutkan Belajar dan Aktivitas
await page.locator("[data-testid=ckl-material]", { hasText: "レストラン" }).click();
await page.waitForURL("**/practice/choukai/learning/class?material=*");
await page.click("[data-testid=dash-open-class]"); // dari dashboard kelas (docs/69) ke isi kelas
await page.click("[data-testid=virtual-tab-materials]");
await page.waitForSelector("[data-testid=choukai-learn-lesson]");
const crumbs = await page.locator("[data-testid=class-shell]").innerText();
ok(crumbs.includes("Choukai Learning"), "kelas: breadcrumb Choukai Learning");
const opt = page.locator("[data-testid=choukai-option]").first();
await opt.waitFor(); await opt.click(); await page.waitForTimeout(1500);
await page.goto(`${B}/practice/choukai/learning?tab=history`);
await page.waitForSelector("[data-testid=ckl-activity]");
ok((await page.locator("[data-testid=ckl-history]").innerText()).includes("Learning Mode"), "Riwayat berisi sesi Learning Mode nyata");
await page.click("[data-testid=ckl-tab-progress]");
await page.waitForSelector("[data-testid=ckl-progress-tab]");
ok((await page.locator("[data-testid=ckl-progress-tab] li").count()) === 6, "progres per kategori");

// Paket JLPT di area JLPT
await page.goto(`${B}/course/jlpt/choukai`);
await page.waitForSelector("[data-testid=choukai-row]");
const jl = await page.locator("[data-testid=choukai-materials]").innerText();
ok(jl.includes("2015") && !jl.includes("レストラン"), "paket JLPT di /course/jlpt/choukai, paket praktis tidak");
ok(jl.includes("Persiapan & Simulasi Ujian JLPT"), "breadcrumb memakai nama program JLPT");
await shot(page, "jlpt-choukai-d");

// Tanpa teks merah
const red = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => {
  const c = getComputedStyle(el).color; const m = c.match(/\d+/g); if (!m || !el.childNodes.length) return false;
  const [r, g, b] = m.map(Number); return r > 150 && g < 80 && b < 80 && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
}).length);
ok(red === 0, "tidak ada teks merah di halaman JLPT");
await page.goto(`${B}/practice/choukai/learning`);
await page.waitForSelector("[data-testid=ckl-material]");
const red2 = await page.evaluate(() => [...document.querySelectorAll("[data-testid=choukai-learning] *")].filter((el) => {
  const c = getComputedStyle(el).color; const m = c.match(/\d+/g); if (!m) return false;
  const [r, g, b] = m.map(Number); return r > 150 && g < 80 && b < 80 && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
}).length);
ok(red2 === 0, "tidak ada teks merah di Choukai Learning");

// Ponsel 390
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, storageState: await ctx.storageState() });
const mp = await m.newPage();
await mp.goto(`${B}/practice/choukai/learning`);
await mp.waitForSelector("[data-testid=ckl-material]");
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok(overflow <= 1, `ponsel: tanpa geser horizontal (${overflow}px)`);
await mp.waitForTimeout(600);
await shot(mp, "learning-overview-m");

ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
