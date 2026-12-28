// E2E dua suara tetap MANABI (docs/185): suara Jepang di ruang kelas diambil dari server dengan kecepatan level yang sedang dibuka,
// disimpan sebagai MP3, bisa diganti laki-laki atau perempuan, dan tidak pernah memakai suara perangkat selama server menyala.
// Butuh TTS_URL menyala dan akun yang punya program aktif (lokal: STUDENT_PORTAL_GATE=false).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
for (const width of [1440, 360]) {
  const c = await browser.newContext({ viewport: { width, height: width < 800 ? 740 : 900 }, extraHTTPHeaders: { origin: B } });
  await c.addInitScript(() => {
    localStorage.setItem("manabi.locale", "id");
    window.__device = 0;
    if (window.speechSynthesis) window.speechSynthesis.speak = () => void window.__device++;
  });
  const r = await c.request.post(`${B}/api/v1/auth/login`, { data: { identifier: process.env.E2E_EMAIL || "demo@example.com", email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  if (!r.ok()) throw new Error(`login ${r.status()}`);
  const page = await c.newPage();
  page.setDefaultTimeout(20000);
  const asked = [];
  page.on("response", (x) => { if (x.url().endsWith("/study/tts")) asked.push({ ...x.request().postDataJSON(), status: x.status(), type: x.headers()["content-type"] }); });
  const at = (id) => page.locator(`[data-testid=${id}]:visible`).first();
  for (const level of ["3", "1"]) {
    asked.length = 0;
    await page.goto(`${B}/vocabulary/learn?view=class&level=${level}&tab=board`);
    await at("virtual-classroom").waitFor();
    await page.waitForTimeout(1500);
    await at("board-step-form").click();
    const btn = page.locator("[data-testid=virtual-classroom] button:visible").filter({ has: page.locator("svg.lucide-volume-2") }).first();
    await btn.click();
    for (let i = 0; i < 60 && !asked.length; i++) await page.waitForTimeout(250);
    ok(asked[0]?.status === 200 && asked[0].type === "audio/mpeg", `${width} N${level}: suara dari server (${asked[0]?.text})`);
    ok(asked[0].level === level, `${width} N${level}: kecepatannya mengikuti level`);
  }
  ok((await page.evaluate(() => window.__device)) === 0, `${width}: suara perangkat tidak dipakai`);
  await c.close();
}
await browser.close();
console.log("✓ semua lulus");
