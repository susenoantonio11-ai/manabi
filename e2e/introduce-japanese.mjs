// E2E kelas Introduce to Japanese (docs/44): panah kartu Intro di /course membuka halaman kelas,
// Back, Roadmap hide/unhide, pindah pertemuan (URL ?lesson), progres, 4 alat kelas, tab Latihan, dan tidak ada teks merah.
// Butuh akun admin (lolos gerbang Student Portal).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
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

await page.goto(`${B}/course/introduce-to-japanese`);
await page.waitForSelector("[data-testid=intro-hub]"); // halaman utama program (docs/117), kelasnya di /class
await page.goto(`${B}/course/introduce-to-japanese/class`);
await page.waitForSelector("[data-testid=class-shell]");
await page.click("[data-testid=dash-open-class]"); // dari dashboard kelas (docs/69) ke isi kelas
ok(await page.locator("[data-testid=class-back]").isVisible(), "tombol Back");
await page.click("[data-testid=roadmap-hide]");
ok((await page.locator("[data-testid=class-roadmap]").count()) === 0, "roadmap disembunyikan");
await page.click("[data-testid=roadmap-show]");
await page.click("[data-testid=roadmap-lesson-h2]");
await page.waitForURL(/lesson=h2/);
await page.click("[data-testid=virtual-tab-materials]");
await page.waitForSelector("[data-testid=kana-shi]");
ok((await page.locator("[data-testid=kana-shi]").count()) === 1, "pertemuan 2 tampil");
await page.waitForSelector("[data-testid=vk-stroke-order]");
for (const tool of ["participants", "chat", "dictionary", "assignments"]) {
  await page.click(`[data-testid=class-tool-${tool}]`);
  if (tool === "chat") {
    await page.waitForSelector("[data-testid=class-chat-panel]");
    await page.click("[data-testid=class-tool-chat]");
    continue;
  }
  await page.waitForSelector("[data-testid=class-drawer]");
  await page.click("[data-testid=class-drawer-close]");
}
ok(true, "4 alat kelas terbuka");
await page.click("[data-testid=virtual-tab-practice]");
await page.click("[data-testid=practice-start]");
await page.click("[data-testid=practice-option] >> nth=0");
ok(await page.locator("[data-testid=practice-next]").isVisible(), "latihan berjalan");
await page.click("[data-testid=class-back]");
await page.waitForSelector("[data-testid=class-dashboard]");
await page.click("[data-testid=class-back]");
await page.waitForURL(/\/course\/introduce-to-japanese$/);
ok(true, "Back kembali ke halaman utama program");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
