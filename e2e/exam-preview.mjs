// E2E ruang ujian dengan soal contoh untuk akun official (docs/122): simulasi, ujian kelas, kuis, dan JFT bisa dibuka tanpa soal di
// Question Bank, selalu ditandai contoh, dan tidak mengirim apa pun ke server. Butuh akun admin lokal. BASE_URL, OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch();
const errors = [];
const sent = [];
for (const width of [1440, 390]) {
  const c = await browser.newContext({ viewport: { width, height: 900 }, locale: "id-ID", reducedMotion: "reduce", deviceScaleFactor: OUT ? 2 : 1 });
  c.setDefaultTimeout(20000);
  await c.addInitScript(() => { try { localStorage.setItem("manabi.locale", "id"); } catch { /* about:blank */ } });
  const r = await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  ok(r.ok(), `login admin (${width})`);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`));
  p.on("request", (q) => { if (/\/practice\/(sessions|mock$)|contoh-/.test(q.url()) && q.method() !== "GET") sent.push(q.url()); });
  const shot = async (name) => {
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name} ${width}: tidak bergeser ke samping`);
    ok(await p.getByTestId("preview-notice").isVisible(), `${name} ${width}: ditandai contoh`);
    if (OUT) { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: true }); }
  };
  const enter = async (query) => {
    await p.goto(`${B}/exam?${query}#pilih`);
    await p.getByTestId("setup-sample").click();
    await p.getByTestId("preview-notice").waitFor();
  };

  await enter("type=class&level=1&category=grammar");
  await p.locator("ol button[aria-pressed]").nth(1).click();
  await p.locator("ol button[aria-pressed=true]").waitFor();
  await shot("ujian-kelas-soal");
  await p.reload();
  ok(await p.locator("ol button[aria-pressed=true]").waitFor().then(() => true, () => false), "ujian kelas: tetap terbuka setelah dimuat ulang");
  await p.getByRole("button", { name: "Kumpulkan" }).last().click();
  await p.getByRole("dialog").getByRole("button", { name: "Kumpulkan" }).click();
  await p.getByText("Skor", { exact: false }).first().waitFor();
  await shot("ujian-kelas-hasil");

  await enter("type=quiz&level=3&category=vocabulary");
  await p.locator("ol button[aria-pressed]").nth(0).click();
  await p.getByText("連れていく. ", { exact: false }).first().waitFor();
  await shot("kuis-jawaban");

  await enter("type=jft");
  await shot("jft-soal");

  await enter("type=jlpt&level=3");
  const sim = p.getByTestId("sim-question");
  for (let i = 0; i < 8; i++) { await sim.locator("fieldset label").nth(1).click(); if (i === 2) { await p.getByTestId("sim-mark").click(); } if (i < 7) await p.getByTestId("sim-next").click(); if (i === 3) await shot("simulasi-soal"); }
  for (let part = 0; part < 2; part++) {
    await p.getByTestId("sim-next").click();
    if (!part && OUT) await p.screenshot({ path: `${OUT}/simulasi-pindah-bagian-${width}.png` });
    await p.getByRole("dialog").getByRole("button").nth(1).click();
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    if (part) break;
    for (let i = 0; i < 8; i++) { await sim.locator("fieldset label").nth(i % 3).click(); if (i === 7) break; await p.getByTestId("sim-next").click(); if (i === 5) await shot("simulasi-bacaan"); }
  }
  await p.getByTestId("once-play").click();
  ok(await p.waitForFunction(() => ["playing", "used"].includes(document.querySelector("[data-testid=once-audio]")?.dataset.state)).then(() => true, () => false), "simulasi: suara 聴解 terdengar");
  await shot("simulasi-suara");
  for (let i = 0; i < 4; i++) { await sim.locator("fieldset label").nth(1).click(); await p.getByTestId("sim-next").click(); }
  await p.getByRole("dialog").getByRole("button").nth(1).click();
  await p.getByTestId("mock-result").waitFor();
  ok(/合格|判定/.test(await p.getByTestId("verdict").innerText()), "simulasi: hasil muncul");
  await shot("simulasi-hasil");
  await c.close();
}
ok(!sent.length, `tidak ada jawaban contoh yang dikirim ke server ${sent.join(" ")}`);
ok(!errors.length, `tanpa kesalahan halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} gagal` : "semua lolos");
process.exit(failed ? 1 : 0);
