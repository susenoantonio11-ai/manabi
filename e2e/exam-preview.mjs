// E2E ruang ujian dengan soal contoh untuk akun official (docs/123, docs/125): simulasi, ujian kelas, kuis, layar penuh, JFT, dan semua hasilnya bisa dibuka tanpa soal di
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
    // Penjaga ujian punya tesnya sendiri (exam-setup.mjs), di sini dimatikan supaya layar penuh bisa dibuka dan ditutup
    const guard = p.getByTestId("guard-switch");
    await guard.waitFor();
    if ((await guard.getAttribute("aria-checked")) === "true") await guard.click();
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
  const askHandIn = async () => {
    if (!phone) return p.getByTestId("room-finish").click();
    await p.getByTestId("pad-open").click();
    await p.getByRole("dialog").locator(".rx-btn.is-wide").click();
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
  await p.waitForFunction(() => /^1 dari 4/.test(document.querySelector("[data-testid=pad-count]")?.textContent ?? "")).catch(() => undefined);
  ok((await p.getByTestId("pad-count").first().textContent()) === "1 dari 4" && (await p.getByTestId("question-count").innerText()).startsWith("Soal 2"), `ujian kelas ${width}: lanjut dari soal pertama yang belum dijawab`);
  await p.getByTestId("sim-later").click();
  await pad(async (box) => ok((await box.locator(".is-marked.is-yellow").count()) === 1, `ujian kelas ${width}: tinjau nanti menjadi kuning`));
  await askHandIn();
  await p.getByTestId("hand-in").waitFor();
  ok(/3 nomor masih kosong/.test(await p.getByTestId("hand-in").innerText()), `ujian kelas ${width}: jendela kumpulkan menyebut nomor kosong`);
  await p.waitForTimeout(300);
  await view("jendela-kumpulkan");
  await p.getByTestId("hand-in").getByRole("button", { name: "Soal 3, belum dijawab" }).click();
  await p.getByRole("dialog").waitFor({ state: "detached" });
  ok((await p.getByTestId("question-count").innerText()).startsWith("Soal 3"), `ujian kelas ${width}: nomor kosong di jendela membuka soalnya`);
  await askHandIn();
  await p.getByTestId("hand-in-go").click();
  await p.getByTestId("class-exam-result").waitFor();
  await p.getByTestId("answer-pad").locator("button.is-yellow").first().click();
  await p.getByTestId("way-home").waitFor();
  await shot("ujian-kelas-hasil");
  await p.getByTestId("way-home").getByTestId("open-lesson").click();
  await p.waitForURL(/\/learn\?.*from=/);
  await p.getByTestId("class-back").filter({ visible: true }).waitFor();
  await p.getByTestId("class-back").filter({ visible: true }).click();
  await p.waitForURL(/\/practice\/session\/contoh-class-\d+\?q=/);
  ok(await p.getByTestId("way-home").filter({ visible: true }).isVisible(), `ujian kelas ${width}: Kembali dari pelajaran pulang ke soal yang tadi`);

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
  await p.getByTestId("quiz-result").waitFor();
  ok(/^3\s*\/ 4/.test(await p.getByTestId("class-score").innerText()), `kuis ${width}: nilai tetap dari jawaban pertama`);
  ok((await p.getByTestId("quiz-result").locator(".is-green").count()) === 5, `kuis ${width}: hasilnya semua hijau`); // empat di lembar, satu di daftar perbaikan
  await shot("kuis-hasil");

  // Layar penuh di soal membaca: bacaan dan soal bersama, jawaban dan waktu tetap berjalan
  // Hiragana di ruang ujian hanya ada kalau siswa menyalakannya di pengaturan (docs/132)
  await p.evaluate(() => localStorage.setItem("manabi.exam.rules", JSON.stringify({ class: { at: "N1:reading", rules: { aids: ["furigana"] } } })));
  await enter("type=class&level=1&category=reading");
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor();
  await p.waitForTimeout(400);
  const cover = () => p.evaluate(() => { const r = document.querySelector(".is-fullview").getBoundingClientRect(); return r.top === 0 && r.left === 0 && r.width === innerWidth && Math.abs(r.height - innerHeight) < 1 && !!document.elementFromPoint(innerWidth / 2, 6)?.closest(".is-fullview"); });
  ok(await cover(), `layar penuh ${width}: menutupi seluruh layar termasuk header`);
  ok(await p.locator(".sim-passage").isVisible(), `layar penuh ${width}: bacaan terlihat`);
  await view("layar-penuh-bacaan");
  if (phone) await p.getByTestId("split-ask").click();
  else ok(await p.evaluate(() => { const a = document.querySelector(".fv-read").getBoundingClientRect(), b = document.querySelector(".fv-ask").getBoundingClientRect(); return b.top >= a.bottom && Math.abs(a.width - b.width) < 2; }), `layar penuh ${width}: bacaan selebar halaman, soalnya di bawah`);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector(".rx-book")).backgroundColor === "rgb(255, 255, 255)"), `layar penuh ${width}: halaman soal putih`);
  await answers.nth(3).click();
  await view("layar-penuh-soal");
  ok((await p.getByRole("timer").filter({ visible: true }).count()) === 1, `layar penuh ${width}: sisa waktu terlihat`);
  await p.getByTestId("tool-furigana").click();
  await p.getByTestId("tool-font").click();
  await p.getByRole("menuitemradio").first().click();
  await pad(async (box) => {
    ok((await box.getByTestId("pad-count").innerText()) === "1 dari 4", `layar penuh ${width}: lembar jawaban bisa dibuka`);
    ok(await box.evaluate((e) => getComputedStyle(e.closest(".rx-drawer") ?? e).backgroundImage.includes("radial-gradient")), `layar penuh ${width}: lembar jawaban di kertas titik-titik`);
    await p.waitForTimeout(500);
    await view("layar-penuh-lembar");
    await box.getByTestId("question-nav").locator("button").nth(1).click();
  });
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor({ state: "detached" });
  ok(await p.waitForFunction(() => !document.fullscreenElement && document.body.style.overflow !== "hidden").then(() => true, () => false), `layar penuh ${width}: bisa keluar`);
  await p.evaluate(() => Object.defineProperty(document, "fullscreenEnabled", { value: false, configurable: true })); // seperti iPhone
  await p.getByTestId("tool-fullscreen").click();
  ok(await cover(), `layar penuh ${width}: tetap jalan di perangkat tanpa layar penuh browser`);
  // Bacaan saja selayar penuh, sisa waktu tetap terlihat, Esc hanya menutup bacaannya (docs/228)
  await p.getByTestId("passage-full").click();
  ok(await p.evaluate(() => { const r = document.querySelector(".fv-read").getBoundingClientRect(); return r.top === 0 && r.width === innerWidth && Math.abs(r.height - innerHeight) < 1; }), `bacaan penuh ${width}: menutupi seluruh layar`);
  ok(await p.evaluate(() => [...document.querySelectorAll("[role=timer]")].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })), `bacaan penuh ${width}: sisa waktu terlihat`);
  await view("bacaan-penuh");
  await p.keyboard.press("Escape");
  ok((await p.locator(".fv-read.is-big").count()) === 0 && (await p.locator(".is-fullview").count()) === 1, `bacaan penuh ${width}: Esc kembali ke soal`);
  await p.getByTestId("tool-font").click();
  await p.getByRole("menuitemradio").nth(1).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("menuitemradio").first().waitFor({ state: "detached" });
  ok((await p.locator(".is-fullview").count()) === 1, `layar penuh ${width}: Esc menutup menu dulu`);
  await p.keyboard.press("Escape");
  await p.locator(".is-fullview").waitFor({ state: "detached" });

  // JFT: empat bagian, pindah bagian, layar penuh, dikumpulkan, hasil per bagian
  await enter("type=jft");
  const parts = p.getByTestId("part-strip").getByRole("button");
  ok((await parts.count()) === 4 && (await parts.first().getAttribute("aria-current")) === "step", `jft ${width}: empat bagian ujian`);
  for (let i = 0; i < 8; i++) { await answers.nth(1).click(); await next.click(); }
  ok(/会話と表現/.test(await p.getByTestId("sim-question").locator("h2").innerText()), `jft ${width}: lanjut ke bagian berikutnya`);
  await parts.nth(3).click();
  ok(/読解/.test(await p.getByTestId("sim-question").locator("h2").innerText()), `jft ${width}: bagian bisa dibuka`);
  await answers.nth(1).click();
  await pad(async (box) => ok(/^読解/.test(await box.innerText()) && (await box.getByTestId("pad-count").innerText()) === "1 dari 4", `jft ${width}: lembar memuat bagian yang dibuka`));
  await shot("jft-soal");
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor();
  await p.waitForTimeout(400);
  await view("jft-layar-penuh");
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor({ state: "detached" });
  await askHandIn();
  await p.getByTestId("hand-in-go").click();
  const analysis = async (name) => {
    const text = await p.getByTestId("ai-analysis").filter({ visible: true }).innerText();
    ok(/^Analisis Hasil Ujian\s+Contoh analisis/.test(text) && ["Kelemahan", "Rekomendasi"].every((x) => text.includes(x)) && !/undefined|NaN/.test(text), `${name} ${width}: Analisis Hasil Ujian tampil dan ditandai contoh`);
  };
  await p.getByTestId("jft-result").waitFor();
  ok((await p.getByTestId("part-scores").locator("li").count()) === 4, `jft ${width}: nilai benar per bagian`);
  ok(/detik per soal/.test(await p.getByTestId("paper-time").innerText()) && /Belum tercatat/.test(await p.getByTestId("paper-time").innerText()), `jft ${width}: waktu per bagian`);
  await analysis("jft");
  ok(!/\/ ?250/.test(await p.getByTestId("jft-result").innerText()), `jft ${width}: nilai resmi tidak ditebak`);
  ok((await p.getByTestId("answer-pad").locator("h3").count()) === 4, `jft ${width}: hasil dibagi empat bagian`);
  await shot("jft-hasil");

  await enter("type=jlpt&level=3");
  const sim = p.getByTestId("sim-question");
  await sim.waitFor();
  for (let i = 0; i < 8; i++) { await sim.locator("fieldset label").nth(1).click(); if (i === 2) { await p.getByTestId("sim-later").click(); await pad((box) => box.locator(".rx-pad button").nth(2).click()); } if (i < 7) await p.getByTestId("sim-next").click(); if (i === 3) await shot("simulasi-soal"); }
  for (let part = 0; part < 2; part++) {
    await p.getByTestId("sim-next").click();
    if (!part && OUT) await p.waitForTimeout(300), await p.screenshot({ path: `${OUT}/simulasi-pindah-bagian-${width}.png` });
    await p.getByTestId("hand-in-go").click();
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    if (part) break;
    for (let i = 0; i < 8; i++) { await sim.locator("fieldset label").nth(i % 3).click(); if (i === 7) break; await p.getByTestId("sim-next").click(); if (i === 5) await shot("simulasi-bacaan"); }
  }
  await p.getByTestId("once-play").click();
  ok(await p.waitForFunction(() => ["playing", "used"].includes(document.querySelector("[data-testid=once-audio]")?.dataset.state)).then(() => true, () => false), "simulasi: suara 聴解 terdengar");
  await shot("simulasi-suara");
  for (let i = 0; i < 4; i++) { await sim.locator("fieldset label").nth(1).click(); await p.getByTestId("sim-next").click(); }
  await p.getByTestId("hand-in-go").click();
  await p.getByTestId("mock-result").waitFor();
  ok(/合格|判定|基準点/.test(await p.getByTestId("verdict").innerText()), "simulasi: hasil muncul");
  await analysis("simulasi");
  await shot("simulasi-hasil");

  await p.goto(`${B}/exam?type=jlpt&level=1`);
  await p.locator("[data-testid=setup-start]:not([disabled])").click();
  await sim.waitFor();
  ok(/\/mock-exam\/session\//.test(p.url()), `atur lebih rinci ${width}: masuk ke ruang simulasi yang sama`);
  await c.close();
}
ok(!sent.length, `tidak ada jawaban contoh yang dikirim ke server ${sent.join(" ")}`);
ok(!errors.length, `tanpa kesalahan halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} gagal` : "semua lolos");
process.exit(failed ? 1 : 0);
