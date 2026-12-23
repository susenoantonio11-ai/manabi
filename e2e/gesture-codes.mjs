// E2E docs/83: kartu kode gestur dan ekspresi Sensei di Add Material. Butuh satu video avatar yang gesturnya sudah terbaca.
// E2E_EMAIL dan E2E_PASSWORD = akun admin. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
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
await page.goto(`${B}/course/add-material?section=explainer`);
await page.click("[data-testid=exv-items] button");
const card = page.locator("[data-testid=exg][data-status=done]");
await card.waitFor({ timeout: 60000 });
ok((await card.locator("[data-testid=exg-list] li").count()) > 0, "daftar gestur tampil");
ok(!(await card.innerText()).includes("gesture."), "semua teks diterjemahkan");
const first = card.locator("[data-testid=exg-list] li").nth(2);
await first.locator("button").click();
await page.waitForFunction(() => [...document.querySelectorAll("video")].some((v) => v.currentTime > 0.5), null, { timeout: 20000 });
ok(true, "menekan waktu memutar bagian itu");
await card.locator("summary").click();
ok((await card.locator("dl > div").count()) === 15, "arti 10 kode gestur dan 5 kode ekspresi");
for (const w of [1440, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `tidak bergeser ke samping di ${w}`);
  if (SHOTS) await page.addStyleTag({ content: "header:not(.mam-card-head), nextjs-portal { display: none !important; }" });
  if (SHOTS) await card.screenshot({ path: `${SHOTS}/kartu-gestur-${w}.png` });
}
ok(!errors.length, `tanpa galat halaman ${errors}`);
await browser.close();
