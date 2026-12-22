// E2E Phase 5: mode belajar (umpan balik langsung).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "./screenshots";
mkdirSync(out, { recursive: true });
const B = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: "id-ID" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const step = (s) => console.log("✓", s);
const optionButtons = () => page.locator("ol li button");

await page.goto(`${B}/login`);
await page.fill("#identifier", "demo@example.com");
await page.fill("#password", "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

// Mode belajar: umpan balik langsung, auto-submit setelah semua dijawab
await page.goto(`${B}/practice/start?mode=random&count=3`);
await page.waitForURL(/\/practice\/session\//);
await page.waitForSelector("[aria-label='Navigasi soal'] button");
const n = await page.locator("[aria-label='Navigasi soal'] button").count();
step(`sesi belajar dibuat dengan ${n} soal`);
for (let i = 0; i < n; i++) {
  await optionButtons().first().click();
  await page.waitForSelector("[aria-label='Benar'], [aria-label='Salah']");
  if (i === 0) await page.screenshot({ path: `${out}/p5-02-learning-feedback.png`, fullPage: true });
  if (i < n - 1) await page.getByRole("button", { name: /Berikutnya/ }).click();
}
await page.waitForSelector("text=/Skor \\d+\\/\\d+/");
step("mode belajar: kunci langsung tampil dan hasil muncul setelah soal terakhir");

// Mode ujian, simulasi, dan hasil diuji di e2e/exam-room.mjs
await browser.close();
if (errors.length) { console.error("Console errors:", errors); process.exit(1); }
console.log("Phase 5 E2E OK");
