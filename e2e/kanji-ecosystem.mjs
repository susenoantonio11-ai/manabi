// E2E ekosistem Kanji (docs/55): hub /kanji (banner, dua kartu, modul, fitur Asal-usul Kanji), Kanji Learning di
// ClassShell (roadmap per modul 50 kanji, hanya modul aktif terbuka, 5 pertemuan, urutan goresan KanjiVG, asal-usul
// dari Wiktionary dengan sumber/lisensi/revisi atau status kosong jujur, status belajar tersimpan, Latihan per modul,
// Chat hanya saat diklik), Kanji Practice (Learning Materials kategori kanji atau status kosong), Kanji Library lama
// dialihkan ke hub, label sidebar "Kanji" tidak berubah, dan tidak ada teks merah.
// Butuh akun admin (gerbang Student Portal) dan data Kanji Library (scripts.seed).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#email", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname === "/");

// API: modul tersusun N5 -> N1, 50 kanji per modul
const mods = await (await page.request.get(`${B}/api/v1/kanji-library/modules`)).json();
ok(mods.module_size === 50 && mods.modules.length > 1, `ada ${mods.modules.length} modul berisi 50 kanji`);
ok(mods.modules[0].levels[0] === 5, "modul 1 dimulai dari N5");
ok(mods.modules.at(-1).levels.at(-1) === 1, "modul terakhir berakhir di N1");

// Hub
await page.goto(`${B}/kanji`);
await page.waitForSelector("[data-testid=kanji-hub]");
ok(await page.locator(".mnb-scene").count() === 1, "banner pemandangan tetap di hub");
for (const id of ["kanji-card-learning", "kanji-card-practice", "kanji-plan", "kanji-modules", "kanji-origin-feature", "kanji-progress"])
  ok(await page.locator(`[data-testid=${id}]`).isVisible(), `hub: ${id}`);
ok((await page.locator("[data-testid=kanji-plan] a").first().getAttribute("href")) === "/planner", "jadwal ke Jadwal Belajar");
const sideKanji = page.locator("nav a[href='/kanji']");
ok(await sideKanji.count() >= 1 && /Kanji/.test(await sideKanji.first().innerText()), "sidebar tetap berlabel Kanji");

// Learning
await page.goto(`${B}/kanji/learn?module=1`);
await page.waitForSelector("[data-testid=kanji-lesson]");
ok(await page.locator("[data-testid=class-shell] [data-testid=class-back]").isVisible(), "Back ada");
ok(await page.locator(".mcl-group-toggle[aria-expanded=true]").count() === 1, "hanya modul aktif terbuka");
ok(await page.locator("[data-testid^=kanji-meeting-]").count() === 5, "modul berisi 5 pertemuan");
ok(await page.locator("[data-testid=kanji-stroke]").isVisible(), "urutan goresan KanjiVG tampil");
await page.click("[data-testid=roadmap-hide]");
ok(await page.locator("[data-testid=class-roadmap]").count() === 0, "roadmap disembunyikan");
await page.click("[data-testid=roadmap-show]");
await page.waitForSelector("[data-testid=class-roadmap]");

// Asal-usul: 森 punya data asli, dengan sumber + lisensi + revisi
await page.goto(`${B}/kanji/learn?char=${encodeURIComponent("森")}`);
await page.waitForSelector("[data-testid=kanji-origin]");
const org = page.locator("[data-testid=kanji-origin]");
ok(/CC BY-SA 4\.0/.test(await org.innerText()), "asal-usul 森 menampilkan lisensi CC BY-SA 4.0");
ok(await org.locator("a[href*='oldid=']").count() >= 1, "asal-usul menautkan revisi Wiktionary");
ok(await page.locator("[data-testid=kanji-row][aria-current=step]").count() === 1, "kanji aktif ditandai di roadmap");

// Status tersimpan
await page.click("[data-testid=kanji-status-learning]");
await page.waitForSelector("[data-testid=kanji-status-learning][aria-checked=true]");
const st = await (await page.request.get(`${B}/api/v1/kanji-library/kanji/${encodeURIComponent("森")}`)).json();
ok(st.status === "learning" || st.state?.status === "learning", "status belajar tersimpan di backend");

// Chat hanya saat diklik
ok(await page.locator(".mcl-chat-dock, [data-testid=sensei-chat]").count() === 0, "chat tidak tampil sebelum diklik");

// Latihan per modul
await page.click("[data-testid=class-tab-practice]");
await page.waitForSelector("[data-testid=quiz], [data-testid=kanji-drill]");
ok(true, "tab Latihan memuat kuis modul");

// Practice
await page.goto(`${B}/kanji/practice?level=5`);
await page.waitForSelector("[data-testid=class-shell]");
ok(await page.locator("[data-testid=kanji-practice-empty], [data-testid=dokkai-option], [data-testid=practice-empty], [data-testid^=kanji-]").count() > 0, "Kanji Practice tampil (materi nyata atau status kosong)");

// Kanji Library lama dihapus, alamatnya dialihkan (rincian: e2e/removed-pages.mjs)
await page.goto(`${B}/library/kanji`);
ok(new URL(page.url()).pathname === "/kanji", "Kanji Library lama dialihkan ke hub");

// Tidak ada teks merah
for (const p of ["/kanji", "/kanji/learn?module=1"]) {
  await page.goto(`${B}${p}`);
  await page.waitForLoadState("networkidle");
  const red = await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => {
    if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
    const m = getComputedStyle(el).color.match(/\d+/g); if (!m) return false;
    const [r, g, b] = m.map(Number); return r > 150 && g < 90 && b < 90;
  }).length);
  ok(red === 0, `tidak ada teks merah di ${p}`);
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
