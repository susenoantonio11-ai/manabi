// E2E keterangan sumber satu tautan (docs/118): halaman belajar tidak lagi menulis nama lisensi, tautannya menuju baris yang
// ada di /sources, dan kalimat Tatoeba, revisi Wiktionary, serta berita yang dibuka tetap bisa ditemukan di sana.
// Butuh akun admin (gerbang Student Portal) dan data Kanji Library serta kosakata (scripts.seed).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const CREDIT = /CC BY|Ulrich Apel|EDRDG|Tatoeba #|tanos/;

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

const hrefs = new Set();
for (const path of ["/", "/kanji", `/kanji/learn?char=${encodeURIComponent("森")}`, "/vocabulary/learn?view=class", "/practice/reading", "/practice/reading/library", `/library/kanji/${encodeURIComponent("森")}`]) {
  await page.goto(B + path);
  const links = page.locator("main [data-testid=source-link], [data-testid=source-link]");
  await links.first().waitFor({ state: "attached" });
  await page.waitForLoadState("networkidle");
  const found = await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  found.forEach((h) => hrefs.add(h));
  ok(!CREDIT.test(await page.innerText("body")), `${decodeURIComponent(path)}: ${found.length} tautan sumber, tanpa tulisan lisensi`);
}

await page.goto(`${B}/sources`);
await page.waitForSelector("[data-testid=sources]");
for (const h of hrefs) {
  const id = h.split("#")[1];
  if (id) ok(await page.locator(`[id="${id}"]`).count() === 1, `#${id} ada di Sumber & Lisensi`);
}
ok([...hrefs].some((h) => h.includes("kalimat=")) && [...hrefs].some((h) => h.includes("kanji=")), "nomor kalimat dan revisi ikut di tautan");

await page.goto(`${B}/sources?kalimat=123_456,789&kanji=${encodeURIComponent("森.42,<b>.1")}`);
await page.waitForSelector("[data-testid=source-opened-wiktionary]");
const sentences = page.locator("[data-testid=source-opened-tatoeba] a");
ok(await sentences.count() === 1 && (await sentences.first().getAttribute("href")).endsWith("/789"), "hanya nomor kalimat yang sah yang ditautkan");
ok(/oldid=42$/.test(await page.getAttribute("[data-testid=source-opened-wiktionary] a", "href")), "revisi Wiktionary yang dibuka ditautkan");

await page.setViewportSize({ width: 390, height: 844 });
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "ponsel tidak bergeser ke samping");
await browser.close();
