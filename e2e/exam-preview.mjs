// E2E ruang ujian dengan soal contoh untuk akun official (docs/123, docs/125): simulasi, ujian kelas, kuis, layar penuh, dan JFT bisa dibuka tanpa soal di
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

  const answers = p.getByTestId("sim-question").locator("fieldset label");
  const next = p.getByTestId("sim-next");
  const phone = width < 1024;
  /** Lembar jawaban: di samping soal, atau dari bar bawah di ponsel. */
  const pad = async (use) => {
    if (phone) await p.getByTestId("pad-open").click();
    const box = phone ? p.getByRole("dialog").getByTestId("answer-pad") : p.getByTestId("answer-pad").first();
    await box.waitFor();
    await use(box);
    if (phone && (await p.getByRole("dialog").count())) await p.keyboard.press("Escape");
    if (phone) await p.getByRole("dialog").waitFor({ state: "detached" });
  };
  const view = (name) => OUT && p.screenshot({ path: `${OUT}/${name}-${width}.png` });

  // Ujian kelas: lembar terisi, tinjau nanti, dimuat ulang, dikumpulkan, hasil dengan jalan pulang
  await enter("type=class&level=1&category=grammar");
  await answers.nth(1).click();
  await pad(async (box) => {
    await box.locator("button .is-mine").waitFor();
    ok((await box.locator("button .is-mine").innerText()) === "2", `ujian kelas ${width}: jawaban terisi di lembar jawaban`);
    ok(!(await box.locator(".is-key").count()), `ujian kelas ${width}: kunci tidak terlihat`);
  });
  await shot("ujian-kelas-soal");
  await p.reload();
  await p.getByTestId("pad-count").first().waitFor({ state: "attached" });
  ok((await p.getByTestId("pad-count").first().textContent()) === "1 dari 4" && (await p.getByTestId("question-count").innerText()).startsWith("Soal 2"), `ujian kelas ${width}: lanjut dari soal pertama yang belum dijawab`);
  await p.getByTestId("sim-later").click();
  await pad(async (box) => ok((await box.locator(".is-marked.is-yellow").count()) === 1, `ujian kelas ${width}: tinjau nanti menjadi kuning`));
  await p.getByTestId("room-finish").click();
  await p.getByRole("dialog").getByRole("button", { name: "Kumpulkan" }).click();
  await p.getByTestId("class-exam-result").waitFor();
  await p.getByTestId("answer-pad").locator("button.is-yellow").first().click();
  await p.getByTestId("way-home").waitFor();
  await shot("ujian-kelas-hasil");

  // Kuis: salah = jalan pulang, diulang di akhir, nomornya menjadi hijau
  await enter("type=quiz&level=3&category=vocabulary");
  await answers.nth(0).click();
  await p.getByTestId("way-home").waitFor();
  await shot("kuis-jawaban");
  await next.click();
  for (const n of [0, 1, 3]) { await answers.nth(n).click(); await p.locator(".sim-answers .is-key").waitFor(); await next.click(); }
  ok(/Diulang, 1 dari 1/.test(await p.getByTestId("question-count").innerText()), `kuis ${width}: soal salah muncul lagi di akhir`);
  await answers.nth(1).click();
  ok(/Belum tepat/.test(await p.getByTestId("quiz-again").innerText()) && (await next.isDisabled()), `kuis ${width}: salah lagi, boleh memilih sekali lagi`);
  await answers.nth(2).click();
  await p.getByText("Nomor 1 sekarang hijau", { exact: false }).waitFor();
  await pad(async (box) => ok((await box.locator("button.is-green").count()) === 4 && !(await box.locator("button.is-yellow").count()), `kuis ${width}: semua nomor hijau`));
  await next.click();
  await p.getByText("Skor", { exact: false }).first().waitFor();
  ok(/3\/4/.test(await p.getByText("Skor", { exact: false }).first().innerText()), `kuis ${width}: nilai tetap dari jawaban pertama`);

  // Layar penuh di soal membaca: bacaan dan soal bersama, jawaban dan waktu tetap berjalan
  await enter("type=class&level=1&category=reading");
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor();
  await p.waitForTimeout(400);
  const cover = () => p.evaluate(() => { const r = document.querySelector(".is-fullview").getBoundingClientRect(); return r.top === 0 && r.left === 0 && r.width === innerWidth && Math.abs(r.height - innerHeight) < 1 && !!document.elementFromPoint(innerWidth / 2, 6)?.closest(".is-fullview"); });
  ok(await cover(), `layar penuh ${width}: menutupi seluruh layar termasuk header`);
  ok(await p.locator(".sim-passage").isVisible(), `layar penuh ${width}: bacaan terlihat`);
  await view("layar-penuh-bacaan");
  if (phone) await p.getByTestId("split-ask").click();
  else ok(await p.evaluate(() => { const a = document.querySelector(".fv-read").getBoundingClientRect(), b = document.querySelector(".fv-ask").getBoundingClientRect(); return b.left >= a.right && Math.abs(a.top - b.top) < 2; }), `layar penuh ${width}: bacaan dan soal berdampingan`);
  await answers.nth(3).click();
  await view("layar-penuh-soal");
  ok((await p.getByRole("timer").filter({ visible: true }).count()) === 1, `layar penuh ${width}: sisa waktu terlihat`);
  await p.getByTestId("tool-furigana").click();
  await p.getByTestId("tool-font").click();
  await p.getByRole("menuitemradio").first().click();
  await p.getByTestId("pad-open").click();
  await p.getByRole("dialog").getByTestId("answer-pad").waitFor();
  ok((await p.getByRole("dialog").getByTestId("pad-count").innerText()) === "1 dari 4", `layar penuh ${width}: lembar jawaban bisa dibuka`);
  await p.waitForTimeout(500);
  await view("layar-penuh-lembar");
  await p.getByRole("dialog").getByTestId("question-nav").locator("button").nth(1).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor({ state: "detached" });
  ok(await p.waitForFunction(() => !document.fullscreenElement && document.body.style.overflow !== "hidden").then(() => true, () => false), `layar penuh ${width}: bisa keluar`);
  await p.evaluate(() => Object.defineProperty(document, "fullscreenEnabled", { value: false, configurable: true })); // seperti iPhone
  await p.getByTestId("tool-fullscreen").click();
  ok(await cover(), `layar penuh ${width}: tetap jalan di perangkat tanpa layar penuh browser`);
  await p.getByTestId("tool-font").click();
  await p.getByRole("menuitemradio").nth(1).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("menuitemradio").first().waitFor({ state: "detached" });
  ok((await p.locator(".is-fullview").count()) === 1, `layar penuh ${width}: Esc menutup menu dulu`);
  await p.keyboard.press("Escape");
  await p.locator(".is-fullview").waitFor({ state: "detached" });

  await enter("type=jft");
  await shot("jft-soal");

  await enter("type=jlpt&level=3");
  const sim = p.getByTestId("sim-question");
  await sim.waitFor();
  for (let i = 0; i < 8; i++) { await sim.locator("fieldset label").nth(1).click(); if (i === 2) { await p.getByTestId("sim-later").click(); await pad((box) => box.locator(".rx-pad button").nth(2).click()); } if (i < 7) await p.getByTestId("sim-next").click(); if (i === 3) await shot("simulasi-soal"); }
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
