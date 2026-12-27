// Menangkap hasil simulasi yang asli untuk halaman promosi Smart Exam Room (docs/158), tiga bahasa.
// Jalankan lagi bila tampilan hasilnya berubah (video ruangnya: record-exam-tour.mjs). Butuh akun demo lokal berperan admin karena soalnya soal contoh (docs/123).
// Hasilnya PNG di OUT, lalu diubah ke frontend/public/exam/promo/*.webp. BASE_URL, OUT, LANGS, E2E_EMAIL, E2E_PASSWORD opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "/tmp/exam-promo";
mkdirSync(OUT, { recursive: true });
const HIDE = "nextjs-portal, .lp-header, .lp-promo, [data-testid=preview-notice], .mcl-crumbs, .snf, [data-testid^=sensei-float] { display: none !important }";
/** Kunci soal contoh, supaya hasilnya tidak nol dan tidak sempurna. */
const GOOD = ["ひやす", "連れていく", "止めてある", "休みです", "ええ、いいですよ。"];

const browser = await chromium.launch();
async function open(lang, width) {
  const c = await browser.newContext({ viewport: { width, height: width < 700 ? 780 : 900 }, deviceScaleFactor: width < 700 ? 3 : 2, extraHTTPHeaders: { origin: B }, reducedMotion: "reduce", locale: "id-ID", timezoneId: "Asia/Jakarta" });
  c.setDefaultTimeout(60000);
  await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  return c.newPage();
}
/** Gambar satu bagian halaman. */
async function save(p, name, id) {
  await p.addStyleTag({ content: HIDE });
  await p.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
  await p.mouse.move(2, 2);
  await p.waitForTimeout(500);
  await p.getByTestId(id).screenshot({ path: `${OUT}/${name}.png` });
  console.log(name);
}

async function simulation(lang, width) {
  const phone = width < 700;
  const tail = `${phone ? "-hp" : ""}-${lang}`;
  const p = await open(lang, width);
  await p.goto(`${B}/exam?type=jlpt&level=3#pilih`);
  await p.getByTestId("setup-sample").click();
  const q = p.getByTestId("sim-question");
  await q.waitFor();
  const answer = async (k) => {
    const all = q.locator("fieldset label");
    const texts = await all.allInnerTexts();
    const i = texts.findIndex((x) => GOOD.some((g) => x.includes(g)));
    await all.nth(i < 0 ? k % texts.length : i).evaluate((e) => e.click());
    await p.waitForTimeout(120);
  };
  const next = () => p.getByTestId("sim-next").click();
  const handIn = async () => {
    await p.getByTestId("hand-in-go").click();
    await p.getByRole("dialog").waitFor({ state: "hidden" });
  };
  for (let i = 0; i < 8; i++) {
    await answer(i + 1);
    // Tinjau nanti langsung pindah ke soal berikutnya
    await (i === 2 ? p.getByTestId("sim-later").click() : next());
  }
  await handIn();
  for (let i = 0; i < 8; i++) { await answer(i); await next(); }
  await handIn();
  for (let i = 0; i < 4; i++) { await answer(i + 1); await next(); }
  await p.getByTestId("hand-in-go").click();
  await p.getByTestId("mock-result").waitFor();
  await save(p, `nilai${tail}`, "mock-result");
  if (!phone) await save(p, `analisis${tail}`, "ai-analysis");
}

for (const lang of (process.env.LANGS || "id,en,ja").split(",")) {
  await simulation(lang, 1280);
  await simulation(lang, 390);
}
await browser.close();
