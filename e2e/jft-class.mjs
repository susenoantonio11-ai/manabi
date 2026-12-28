// E2E kelas JFT (docs/45): dari /course/jft (isinya dijaga jft-program.mjs) ke lima kelasnya,
// tiap kelas memakai ClassShell (Back, Roadmap hide/unhide, pindah pertemuan, 4 alat, Latihan), Kanji memuat
// pemutar urutan goresan, Choukai menampilkan status audio belum tersedia, dan tidak ada teks merah.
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
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.getItem("manabi.locale") ?? localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

await page.goto(`${B}/course/jft`);
await page.waitForURL("**/course/jft");
await page.waitForSelector("[data-testid=jft-hub]:visible");
await page.waitForFunction(() => document.documentElement.lang === "id");
const id = (x) => page.locator(`[data-testid=${x}]:visible`);
const red = async () =>
  page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("main *")) {
      if (!el.offsetParent) continue; // Next menyimpan halaman sebelumnya tersembunyi di DOM
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
      if (r > 150 && g < 90 && b < 90) bad.push(el.textContent.trim().slice(0, 30));
    }
    return bad;
  });
const reds = await red();
ok(reds.join() === "paham Jepangnya.", `halaman program: merah hanya di judul kuasnya (${reds})`);

await id("jft-part-talk").click();
await page.click("[data-testid=jft-mod-grammar]:visible");
await page.waitForURL("**/course/jft/grammar");
await page.click("[data-testid=dash-open-class]"); // dari dashboard kelas (docs/69) ke isi kelas
await page.waitForSelector("[data-testid=class-shell]:visible");
ok(await page.locator("[data-testid=class-back]:visible").isVisible(), "tombol Back");
await page.click("[data-testid=roadmap-hide]:visible");
ok((await page.locator("[data-testid=class-roadmap]:visible").count()) === 0, "roadmap disembunyikan");
await page.click("[data-testid=roadmap-show]:visible");
// Modul lain terlipat (aturan 16), jadi buka dulu semua modul
const folded = page.locator(".mcl-group-toggle[aria-expanded=false]:visible");
while (await folded.count()) await folded.first().click();
await page.click("[data-testid=roadmap-lesson-g3]:visible");
await page.waitForURL(/lesson=g3/);
await page.click("[data-testid=virtual-tab-materials]:visible");
ok((await page.locator("[data-testid=jft-examples]:visible").textContent()).includes("行きたい"), "pertemuan ～たいです tampil");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jft-grammar.png`, fullPage: true });
for (const tool of ["participants", "chat", "dictionary", "assignments"]) {
  await page.click(`[data-testid=class-tool-${tool}]`);
  if (tool === "chat") {
    await page.waitForSelector("[data-testid=class-chat-panel]:visible");
    await page.click("[data-testid=sensei-close]:visible");
    continue;
  }
  await page.waitForSelector("[data-testid=class-drawer]:visible");
  await page.click("[data-testid=class-drawer-close]:visible");
}
ok(true, "4 alat kelas terbuka");
await page.click("[data-testid=virtual-tab-practice]:visible");
await page.click("[data-testid=quiz-option]:visible >> nth=0");
ok(await page.locator("[data-testid=quiz-explain]:visible").isVisible(), "latihan grammar dengan pembahasan");
await page.click("[data-testid=virtual-tab-materials]:visible");
await page.click("[data-testid=mark-done]:visible");
const bad = await red();
ok(!bad.length, `kelas tanpa teks merah ${bad.join(" | ")}`);

await page.goto(`${B}/course/jft/vocabulary?view=class&tab=class`);
await page.waitForSelector("[data-testid=jft-words]:visible");
ok(true, "Vocabulary: daftar kata");
await page.goto(`${B}/course/jft/reading?view=class&tab=class`);
await page.waitForSelector("[data-testid=jft-reading]:visible");
ok(true, "Reading: teks");
await page.goto(`${B}/course/jft/choukai?view=class&tab=class`);
await page.waitForSelector("[data-testid=jft-choukai-empty]:visible");
ok(true, "Choukai: status audio belum tersedia");
await page.goto(`${B}/course/jft/kanji?view=class&tab=class`);
await page.waitForSelector("[data-testid=vk-stroke-order]:visible");
await page.waitForSelector("[data-testid=jft-kanji-info] dl, [data-testid=jft-kanji-missing]");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jft-kanji.png`, fullPage: true });
ok(true, "Kanji: data dan urutan goresan");

await page.goto(`${B}/course/jft`);
await id("jft-part-talk").click();
await id("jft-modules").getByText(/^1 dari \d+/).waitFor();
ok((await id("jft-start").getAttribute("href")).startsWith("/course/jft/"), "progres tercatat dan Lanjutkan membuka pelajaran terakhir");
await page.click("[data-testid=class-back]:visible");
await page.waitForURL(/\/course\/jft\/kanji/);
ok(true, "Back kembali ke halaman sebelumnya"); // dibuka langsung = daftar program, diuji di page-back.mjs
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
