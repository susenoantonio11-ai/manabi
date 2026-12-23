// E2E kartu Suara resmi MANABI di Settings (docs/85). Daftar suara HeyGen ditiru di browser, aturan servernya diuji di tests/test_video_maker.py.
//   SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const errors = [];
for (const [size, viewport] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2 })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const real = await page.request.get(`${B}/api/v1/admin/official-voice`);
  ok(real.ok() && (await real.json()).chars > 0, `${size}: server menghitung panjang naskah`);
  let voice = null;
  await page.route("**/api/v1/admin/official-voice", (r) => {
    if (r.request().method() === "PUT") voice = r.request().postDataJSON().voice;
    return r.fulfill({ json: { voice, items: [{ id: "klon-1", name: "Hi I'm excited you're here this is your voice clone preview take", preview: `${B}/x.mp3` }], note: null, chars: 15181, cost: 0.23 } });
  });
  await page.goto(`${B}/settings`);
  const card = page.locator("[data-testid=official-voice-card]"), btn = page.locator("[data-testid=official-voice-toggle]");
  await btn.waitFor();
  ok(voice === null && (await btn.innerText()).includes("Jadikan suara resmi"), `${size}: awalnya mati`);
  ok((await page.locator("[data-testid=official-voice-cost]").innerText()).includes("$0.23"), `${size}: biaya terlihat sebelum ditekan`);
  await btn.click();
  await card.getByText("suara resmi", { exact: true }).waitFor();
  ok(voice === "klon-1", `${size}: suara resmi menyala`);
  if (SHOTS) await card.screenshot({ path: `${SHOTS}/official-voice-${size}.png` });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: tanpa geser samping`);
  await btn.click();
  await page.waitForFunction(() => document.querySelector("[data-testid=official-voice-toggle]").textContent.includes("Jadikan"));
  ok(voice === null, `${size}: bisa kembali ke suara server`);
}
ok(!errors.length, `tanpa galat halaman ${errors.join()}`);
await browser.close();
