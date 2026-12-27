// E2E docs/153: コツ diisi otomatis sebagai draf untuk pola yang pembahasannya sudah tayang, lalu disetujui sekaligus.
// Backend lokal AI_PROVIDER=mock STUDENT_PORTAL_GATE=false. Jalankan e2e/tip-fill-seed.py dulu. Server memeriksa antrean tiap menit.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const p = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: Number(process.env.SCALE || 1) })).newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
const at = (id) => p.getByTestId(id);
const api = (path) => p.evaluate(async (u) => (await fetch(`/api/v1${u}`, { credentials: "same-origin" })).json(), path);
const flat = async (w) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `tanpa geser samping (${w}px)`);
await p.goto(`${B}/login`);
await p.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await p.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await p.locator("form button[type=submit]").first().click();
await p.waitForURL((u) => !u.pathname.startsWith("/login"));
await p.goto(`${B}/course/add-material?section=all&tips=1`);
await at("tip-auto").waitFor();
await p.waitForSelector("[data-testid=tip-auto][data-on=true][data-todo='0']", { timeout: 100000 });
await at("tip-1").waitFor();
const { auto } = await api("/admin/pattern-tips");
const drafts = await api("/admin/pattern-tips/drafts?limit=600");
ok(auto.used >= 1 && drafts.total >= 3, `${drafts.total} pola terisi tanpa menekan tombol`);
const keys = drafts.items.map((x) => `key=${encodeURIComponent(x.key)}`).join("&");
ok((await api(`/study/explainers/tips?${keys}`)).length === 0, "siswa belum menerima draf");
if (SHOTS) await p.screenshot({ path: `${SHOTS}/7-otomatis-1440.png` });
await at("tip-auto-off").click();
await p.waitForSelector("[data-testid=tip-auto][data-on=false]");
await at("tip-auto-on").click();
await p.waitForSelector("[data-testid=tip-auto][data-on=true]");
ok(true, "bisa dihentikan dan dinyalakan lagi");
for (const [w, h] of [[1440, 1000], [390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(300);
  await flat(w);
}
if (SHOTS) await p.screenshot({ path: `${SHOTS}/7-otomatis-360.png` });
ok(drafts.good.length > 0, `${drafts.good.length} lolos pemeriksaan ulang`);
await at("tip-approve-good").click();
await at("tip-approve-good-yes").click();
await at("tip-note").waitFor();
ok((await api(`/study/explainers/tips?${keys}`)).length === drafts.good.length, "satu tombol menyetujui semua yang lolos, dan siswa melihatnya");
ok(!errors.length, `tanpa galat halaman ${errors}`);
await browser.close();
console.log("SELESAI");
