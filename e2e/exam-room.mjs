// E2E Smart Exam Room (docs/120): kartu ujian, jatah detik, kelas, Studio Choukai, lembar jawaban dan jalan pulangnya, tujuan,
// alamat lama, tamu, tiga bahasa, dan lebar layar. Butuh akun admin lokal. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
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
const errors = [];
const browser = await chromium.launch();
const context = async (locale, more = {}) => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", ...more });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* about:blank */ } }, locale);
  c.on("page", (p) => p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`)));
  return c;
};
const open = async (c, path) => { const p = await c.newPage(); await p.goto(`${B}${path}`); await p.getByTestId("exam-room").waitFor(); return p; };
const text = (p, id) => p.getByTestId(id).innerText();
const has = (p, id, re) => p.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(`[data-testid="${i}"]`)?.textContent ?? ""), [id, re]).then(() => true, () => false);

// Tamu: semua contoh bisa dicoba, memulai ujian mengarah ke login
const guest = await context("id");
const g = await open(guest, "/exam?type=jlpt");
ok((await g.getByTestId("exam-sheet").getAttribute("data-sample")) === "true" && (await g.getByTestId("sheet-sample").isVisible()), "tamu: lembar jawaban ditandai contoh");
const papers = {};
for (const l of [5, 4, 3, 2, 1]) {
  await g.getByTestId(`sheet-level-${l}`).click();
  papers[l] = (await g.locator("[data-testid^=sheet-paper-] b").allInnerTexts()).map((x) => Number(x.split("/").pop().match(/\d+/)[0]));
}
ok(JSON.stringify(papers) === JSON.stringify({ 5: [21, 22, 24], 4: [28, 29, 28], 3: [35, 38, 28], 2: [71, 30], 1: [66, 30] }) || Object.values(papers).map((x) => x.reduce((a, b) => a + b)).join() === "96,101,101,85,67", `jumlah soal per kertas ${JSON.stringify(papers)}`);
await g.getByTestId("sheet-level-3").click();
// Angka 1 sampai 4 ditulis langsung di atas titik kertas
const cover = await g.evaluate(() => [...document.querySelectorAll(".ec-sheet-body, .ec-block, .ec-no")].filter((e) => getComputedStyle(e).backgroundColor !== "rgba(0, 0, 0, 0)" && !e.matches("button")).length);
ok(cover === 0, "titik kertas tidak ditimpa kertas polos");
ok(!(await g.locator(".ec-block h4").evaluateAll((h) => h.some((x) => /[A-Za-z]{3}/.test(x.textContent)))), "nama 問題 hanya bahasa Jepang");
const before = await text(g, "sheet-home");
await g.locator("[data-testid=sheet-miss]:not(.is-back)").first().click();
await g.getByTestId("path-retry").click();
await g.getByTestId("path-wrong").click();
ok(await g.getByTestId("path-right").isVisible(), "jawaban salah: bisa dicoba lagi");
const back = await g.locator(".ec-no.is-back").count();
await g.getByTestId("path-right").click();
await g.waitForFunction((n) => document.querySelectorAll(".ec-no.is-back").length === n + 1, back);
ok((await text(g, "sheet-home")) !== before, `nomor menjadi hijau dan hitungan naik (${await text(g, "sheet-home")})`);
await g.getByTestId("setup-start").click();
await g.waitForURL(/\/login/);
ok(true, "tamu yang memulai ujian diarahkan ke login");

// Contoh soal per kelas dan Studio Choukai punya halamannya sendiri (docs/158)
await g.goto(`${B}/exam?tab=samples`);
for (const c of ["kanji", "grammar", "reading"]) {
  await g.getByTestId(`class-${c}`).click();
  await g.getByTestId("class-option-1").click();
  ok((await text(g, "class-feedback")).trim().length > 10, `contoh kelas ${c} memberi pembahasan`);
}
await g.getByTestId("studio-play").click();
ok(await g.waitForFunction(() => document.querySelector("[data-testid=studio-play]").dataset.playing === "true").then(() => true, () => false), "Studio Choukai memutar suara");
await g.getByTestId("studio-option-1").click();
ok(/\S/.test(await text(g, "studio-feedback")), "Studio Choukai memberi pembahasan");

// Siswa
const mine = await context("id");
const api = async (m, p, data) => {
  const r = await mine.request[m](`${B}/api/v1${p}`, data ? { data } : undefined);
  if (!r.ok()) throw new Error(`${m} ${p}: ${r.status()} ${await r.text()}`);
  return r.json();
};
await api("post", "/auth/login", { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" });
const folder = await api("post", "/media/folders", { name: `N2 E2E ${Date.now()}`, jlpt_level: 2 });
for (const category of ["kanji", "vocabulary", "grammar", "reading"])
  await Promise.all([0, 1, 2].map((i) => api("post", "/questions", { category, stem_ja: `問題${category}${i}（　　）です。`, options: [1, 2, 3, 4].map((j) => ({ text_ja: `選択${i}-${j}` })), correct_position: 1, difficulty: 3, folder_id: folder.id })));

const page = await open(mine, "/mock-exam?level=2");
ok(new URL(page.url()).pathname === "/exam" && new URL(page.url()).searchParams.get("type") === "jlpt" && (await page.getByTestId("pick-level-2").getAttribute("aria-pressed")) === "true", `alamat Mock Exam lama membuka kartu N2 (${page.url()})`);
await page.goto(`${B}/exam?tab=mock&type=class&category=grammar&level=2`);
ok((await page.getByTestId("pick-act-class").getAttribute("aria-pressed")) === "true" && (await page.getByTestId("pick-class-grammar").getAttribute("aria-pressed")) === "true", "tautan ujian kelas mengisi kartu");
await page.goto(`${B}/exam?type=jft`);
ok(await has(page, "ticket-name", "JFT"), "kartu JFT");
await page.waitForLoadState("networkidle");
ok(/\S/.test(await text(page, "setup-note")), `JFT: siap atau keadaan kosong yang jujur (${await text(page, "setup-note")})`);

// Simulasi N2 dari kartu sampai lembar jawaban
await page.goto(`${B}/exam?type=jlpt&level=2`);
await page.locator("button[data-testid=setup-start]:not([disabled])").waitFor();
ok(!/\b0 menit/.test(await text(page, "exam-ticket")), `kartu ujian: ${await text(page, "setup-minutes")}, ${await text(page, "setup-got")}`);
const minutes = parseInt(await text(page, "setup-minutes"));
await page.getByTestId("setup-start").click();
await page.waitForURL(/\/mock-exam\/session\//);
const sid = new URL(page.url()).pathname.split("/").pop();
await page.getByTestId("section-timer").waitFor();
await page.goto(`${B}/exam`);
await page.getByTestId("exam-open").waitFor();
ok(true, "ujian yang belum selesai bisa dilanjutkan");
let s = await api("get", `/practice/sessions/${sid}`);
ok(minutes === s.timer.sections.reduce((a, x) => a + x.limit_s, 0) / 60, `waktu di kartu sama dengan ruang ujian (${minutes} menit)`);
for (;;) {
  const i = s.timer?.current ?? 0;
  const now = s.items.filter((x) => !s.timer || s.timer.sections[i].categories.includes(x.category));
  // Satu per satu seperti ruang ujian: puluhan jawaban sekaligus ke sesi yang sama menghabiskan koneksi database
  for (const q of now.slice(1)) await api("post", `/practice/sessions/${sid}/answers`, { question_id: q.question_id, option_id: q.options[1].id });
  if (!s.timer || i >= s.timer.sections.length - 1) break;
  s = await api("post", `/practice/sessions/${sid}/next-section`, {});
}
s = await api("post", `/practice/sessions/${sid}/submit`, {});
const missed = s.items.filter((i) => !i.answer?.is_correct);
await page.goto(`${B}/exam`);
await page.getByTestId("sheet-level-2").click();
ok(await has(page, "sheet-score", `${s.items.length - missed.length}.*${s.items.length}`), `lembar jawaban sama dengan API (${(await text(page, "sheet-score")).split("\n")[0]})`);
ok((await page.getByTestId("exam-sheet").getAttribute("data-sample")) === "false" && !(await page.getByTestId("sheet-sample").count()), "lembar siswa tidak ditandai contoh");
if (OUT) await page.screenshot({ path: `${OUT}/hasil-nyata-1440.png`, fullPage: true });

// Jalan pulang: kuis ulang satu soal, dijawab benar, nomornya hijau
await page.getByTestId("path-retry").click();
await page.waitForURL(/\/practice\/session\//);
const rid = new URL(page.url()).pathname.split("/").pop();
let r = await api("get", `/practice/sessions/${rid}`);
ok(r.items.length === 1 && missed.some((m) => m.question_id === r.items[0].question_id), "kuis ulang berisi tepat soal yang salah");
const right = s.items.find((i) => i.question_id === r.items[0].question_id).answer.correct_option_id;
await api("post", `/practice/sessions/${rid}/answers`, { question_id: r.items[0].question_id, option_id: right });
await page.goto(`${B}/exam`);
await page.getByTestId("sheet-level-2").click();
await page.locator(".ec-no.is-back").first().waitFor();
ok((await page.locator(".ec-no.is-back").count()) === 1, "nomor yang sudah benar menjadi hijau");
ok(await has(page, "sheet-home", `1.*${missed.length}`), `hitungan jalan pulang: ${await text(page, "sheet-home")}`);
await page.getByTestId("sheet-retry-all").click();
await page.waitForURL(/\/practice\/session\//);
r = await api("get", `/practice/sessions/${new URL(page.url()).pathname.split("/").pop()}`);
ok(r.items.length === missed.length - 1, "ulangi semua: hanya nomor yang belum pulang");

// Ujian kelas tidak membocorkan kunci, kuis dimulai
await page.goto(`${B}/exam?type=class&category=grammar&level=2`);
await page.locator("button[data-testid=setup-start]:not([disabled])").click();
await page.waitForURL(/\/practice\/session\//);
await page.getByTestId("sim-question").locator("fieldset label").first().click();
await page.waitForTimeout(600);
ok(!(await page.locator(".sim-answers .is-key, .rx-pad .is-key").count()), "Ujian kelas tidak membocorkan kunci");
await page.goto(`${B}/exam?type=quiz&level=2`);
for (const m of ["review", "random", "bookmark"]) ok(await page.getByTestId(`exam-quick-${m}`).waitFor().then(() => true), `Kuis: tautan ${m}`);
await page.locator("button[data-testid=setup-start]:not([disabled])").click();
await page.waitForURL(/\/practice\/session\//);
ok(true, "Kuis dimulai");
await page.goto(`${B}/exam?tab=results`);
await page.getByTestId("result-row").first().waitFor();

// Tujuan menghitung sisa hari
await page.goto(`${B}/exam`);
// Pengingat di paling atas: tanggalnya tersimpan di akun, jamnya berjalan, dan kalimatnya mengikuti sisa hari
const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const setDate = async (n) => {
  await page.getByTestId("exam-reminder").waitFor();
  if (await page.getByTestId("goal-change").count()) await page.getByTestId("goal-change").click();
  await page.getByTestId("goal-date").fill(plus(n));
  await page.getByTestId("goal-save").click();
  await page.getByTestId("goal-change").waitFor();
};
await setDate(5);
ok(await page.locator(".ec-remind.is-now").count(), `5 hari: ${await text(page, "reminder-text")}`);
await setDate(30);
ok(/30/.test(await text(page, "reminder-text")) && (await page.locator(".ec-remind.is-near").count()), `30 hari: ${await text(page, "reminder-text")}`);
const tick = await text(page, "reminder-clock");
await page.waitForFunction((t) => document.querySelector("[data-testid=reminder-clock]").textContent !== t, tick);
ok(true, "jam di pengingat berjalan");
await page.reload();
ok(/30/.test(await text(page, "reminder-days")), `tersimpan setelah dimuat ulang: ${await text(page, "reminder-days")}`);
ok(/30/.test(await text(page, "goal-left")), `jadwal memakai tanggal yang sama: ${await text(page, "goal-left")}`);
ok(await page.evaluate(() => document.querySelector("[data-testid=exam-reminder]").getBoundingClientRect().top < document.querySelector("[data-testid=exam-pick]").getBoundingClientRect().top), "pengingat di atas kartu ujian");
await page.close();

// Tampilan: tanpa robot, tanpa teks merah, tanpa geser samping
const measure = (p) => p.evaluate(() => ({
  over: document.documentElement.scrollWidth - innerWidth,
  robot: [...document.images].filter((i) => /robot|holding-book|take-simulation/.test(i.src)).length,
  red: [...document.querySelectorAll("[data-testid=exam-room] *")].filter((e) => !e.closest("svg") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 150 && g < 90 && b < 90; }).map((e) => e.textContent.slice(0, 20)),
}));
const state = await mine.storageState();
await Promise.all(["id", "en", "ja"].map(async (l) => {
  const c = await context(l, { storageState: state });
  for (const q of l === "id" ? ["", "?tab=results", "?tab=settings", "?tab=samples"] : [""]) {
    const p = await open(c, `/exam${q}`);
    for (const w of [1728, 1440, 1280, 1024, 768, 390, 360]) {
      await p.setViewportSize({ width: w, height: 900 });
      await p.waitForTimeout(200);
      const m = await measure(p);
      ok(m.over <= 0 && !m.robot && !m.red.length, `${l} /exam${q} ${w}px ${JSON.stringify(m)}`);
      if (OUT && [1440, 390].includes(w)) await p.screenshot({ path: `${OUT}/${l}-${q.slice(5) || "utama"}-${w}.png`, fullPage: true });
    }
    await p.close();
  }
}));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
