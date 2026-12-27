// Menangkap ruang ujian, hasil, dan Ruang Belajar yang asli untuk halaman promosi Smart Exam Room (docs/157), tiga bahasa.
// Jalankan lagi bila tampilan ruangnya berubah. Butuh akun demo lokal berperan admin karena soalnya soal contoh (docs/123).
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
/** Gambar yang mencakup semua elemen yang terlihat. screen = hanya sampai tepi bawah layar, supaya bar bawah ponsel ada di tempatnya. */
async function save(p, name, selectors, pad = 0, screen = false) {
  await p.addStyleTag({ content: HIDE });
  await p.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
  await p.mouse.move(2, 2);
  await p.waitForTimeout(500);
  const [x, y, r, b] = await p.evaluate((list) => {
    const at = list.map((s) => [...document.querySelectorAll(s)].find((e) => e.offsetParent)).filter(Boolean).map((e) => e.getBoundingClientRect());
    return [Math.min(...at.map((a) => a.left)), Math.min(...at.map((a) => a.top)), Math.max(...at.map((a) => a.right)), Math.max(...at.map((a) => a.bottom))];
  }, selectors);
  const left = Math.max(0, x - pad), top = Math.max(0, y - pad);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: !screen, clip: { x: left, y: top, width: r - x + 2 * pad, height: screen ? p.viewportSize().height - top : b - y + 2 * pad } });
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
    if (i === 4) {
      await q.locator("fieldset label").nth(2).click();
      await save(p, `ruang${tail}`, ["h1", "[data-testid=sim-question]", "[data-testid=answer-pad]"], phone ? 16 : 28, phone);
    }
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
  await save(p, `nilai${tail}`, ["[data-testid=mock-result]"]);
  await save(p, `analisis${tail}`, ["[data-testid=ai-analysis]"]);
}

async function study(lang) {
  const p = await open(lang, 830);
  await p.goto(`${B}/exam/study?exam=jlpt&level=2&class=grammar`);
  await p.getByTestId("study-sample").click();
  await p.getByTestId("study-question").waitFor();
  await p.waitForTimeout(1500);
  await p.getByTestId("study-red").click();
  await p.getByTestId("study-hint-next").click();
  await p.waitForTimeout(600);
  await save(p, `belajar-${lang}`, [".rb-book", ".rb-tabs"], 6);
}

for (const lang of (process.env.LANGS || "id,en,ja").split(",")) {
  await simulation(lang, 1280);
  await simulation(lang, 390);
  await study(lang);
}
await browser.close();
