// E2E kelas JFT (docs/45): kartu JFT di /course membuka /course/jft, lima kartu fokus berurutan dengan gambar,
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
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

await page.goto(`${B}/course`);
await page.click("[data-testid=course-open-jft]:visible");
await page.waitForURL("**/course/jft");
await page.waitForSelector("[data-testid=jft-course]:visible");
const order = await page.locator("[data-testid^=jft-card-]").evaluateAll((els) => els.map((e) => e.dataset.testid.replace("jft-card-", "")));
ok(order.join(",") === "grammar,vocabulary,reading,choukai,kanji", `urutan kartu ${order.join(",")}`);
const imgs = await page.locator("[data-testid=jft-cards] img").evaluateAll((els) => els.every((i) => i.complete && i.naturalWidth > 0));
ok(imgs, "gambar kartu termuat");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jft-dashboard.png`, fullPage: true });

const red = async () =>
  page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("main *")) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
      if (r > 150 && g < 90 && b < 90) bad.push(el.textContent.trim().slice(0, 30));
    }
    return bad;
  });
ok((await red()).length === 0, "dashboard tanpa teks merah");

await page.click("[data-testid=jft-open-grammar]:visible");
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
ok((await page.locator("[data-testid=jft-examples]:visible").textContent()).includes("行きたい"), "pertemuan ～たいです tampil");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jft-grammar.png`, fullPage: true });
for (const tool of ["participants", "chat", "materials", "assignments"]) {
  await page.click(`[data-testid=class-tool-${tool}]`);
  if (tool === "chat") {
    await page.waitForSelector("[data-testid=class-chat-panel]:visible");
    await page.click("[data-testid=class-tool-chat]:visible");
    continue;
  }
  await page.waitForSelector("[data-testid=class-drawer]:visible");
  await page.click("[data-testid=class-drawer-close]:visible");
}
ok(true, "4 alat kelas terbuka");
await page.click("[data-testid=class-tab-practice]:visible");
await page.click("[data-testid=quiz-option]:visible >> nth=0");
ok(await page.locator("[data-testid=quiz-explain]:visible").isVisible(), "latihan grammar dengan pembahasan");
await page.click("[data-testid=class-tab-class]:visible");
await page.click("[data-testid=mark-done]:visible");
ok((await red()).length === 0, "kelas tanpa teks merah");

await page.goto(`${B}/course/jft/vocabulary?view=class`);
await page.waitForSelector("[data-testid=jft-words]:visible");
ok(true, "Vocabulary: daftar kata");
await page.goto(`${B}/course/jft/reading?view=class`);
await page.waitForSelector("[data-testid=jft-reading]:visible");
ok(true, "Reading: teks");
await page.goto(`${B}/course/jft/choukai?view=class`);
await page.waitForSelector("[data-testid=jft-choukai-empty]:visible");
ok(true, "Choukai: status audio belum tersedia");
await page.goto(`${B}/course/jft/kanji?view=class`);
await page.waitForSelector("[data-testid=vk-stroke-order]:visible");
await page.waitForSelector("[data-testid=jft-kanji-info] dl, [data-testid=jft-kanji-missing]");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jft-kanji.png`, fullPage: true });
ok(true, "Kanji: data dan urutan goresan");

await page.goto(`${B}/course/jft`);
await page.waitForSelector("[data-testid=jft-activity]:visible li", { timeout: 10000 });
ok(true, "aktivitas terakhir tercatat");
await page.click("[data-testid=class-back]:visible");
await page.waitForURL(/\/course$/);
ok(true, "Back kembali ke Course");
const mobile = await (await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "id-ID", storageState: await page.context().storageState() })).newPage();
await mobile.goto(`${B}/course/jft`);
await mobile.waitForSelector("[data-testid=jft-course]:visible");
if (SHOTS) await mobile.screenshot({ path: `${SHOTS}/jft-mobile.png`, fullPage: true });
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
