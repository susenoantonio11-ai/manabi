// E2E kartu Persiapan di Smart Exam Room (docs/126, docs/129): pilihan muncul di tempat, angkanya sama dengan API, semuanya dipakai
// saat mulai, level tanpa soal punya jalan lain, saran dari simulasi terakhir, tamu, tiga bahasa, dan lebar layar.
// Butuh akun admin lokal dan soal N3 dari e2e/prep-page.mjs. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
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
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: OUT ? 2 : 1, ...more });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* about:blank */ } }, locale);
  if (OUT) await c.addInitScript(() => addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>[class*=float], .lp-chrome, header { visibility: hidden !important }</style>")));
  c.on("page", (p) => p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`)));
  return c;
};
const open = async (c, path) => { const p = await c.newPage(); await p.goto(`${B}${path}`); await p.getByTestId("setup-start").first().waitFor(); return p; };
const has = (p, id, re) => p.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(`[data-testid="${i}"]`)?.textContent ?? ""), [id, re]).then(() => true, () => false);
const shot = (p, name) => OUT && p.getByTestId("exam-pick").screenshot({ path: `${OUT}/${name}.png` });

// Tamu melihat pilihan dan isi kartunya, tombolnya menuju login
const guest = await context("id");
const g = await open(guest, "/exam?type=prep&level=3");
ok((await has(g, "ticket-name", "Semua kelas N3$")) && (await has(g, "setup-note", "[Bb]uat akun")), "tamu: persiapan N3 terlihat dengan alasan tertulis");
ok(/^\/register/.test(await g.getByTestId("setup-start").getAttribute("href")), "tamu: tombolnya menuju pendaftaran");

const mine = await context("id");
const login = await mine.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
ok(login.ok(), "login");
const get = async (path) => (await mine.request.get(`${B}/api/v1${path}`)).json();
const p = await open(mine, "/exam");
const front = async () => { if (await p.getByTestId("room-back").count()) await p.getByTestId("room-back").click(); await p.getByTestId("setup-start").waitFor(); };
/** Pilih di layar pengaturan, simpan, lalu kembali ke pintunya. */
const pick = async (...ids) => {
  await p.getByTestId("exam-options").click();
  for (const id of ids) await p.getByTestId(`pick-${id}`).click();
  if (await p.getByTestId("rules-save").isEnabled()) await p.getByTestId("rules-save").click();
  await front();
};
/** Pilihannya terbaca dari tautan analisis di bawah pintu, soalnya dibuka tombol mulai (docs/231). */
const href = () => p.getByTestId("prep-analysis-link").getAttribute("href");
const num = (n) => n.toLocaleString("id-ID");
await p.getByTestId("pick-act-prep").click();
await p.locator("button[data-testid=setup-start]").waitFor();
ok(await has(p, "setup-start", "Persiapan"), "Persiapan mengganti isi dan pintunya di tempat");

// Jumlah soal sama dengan API di semua level, dan tombolnya membawa pilihannya ke halaman persiapan
const CATS = ["kanji", "vocabulary", "grammar", "reading", "listening"];
const NAMES = ["Kanji", "Vocabulary", "Grammar", "Reading", "Choukai"];
const stock = {};
for (const level of [5, 4, 3, 2, 1]) {
  const rows = (await get(`/practice/prep?exam=jlpt&level=${level}`)).rows;
  stock[level] = Object.fromEntries(CATS.map((c) => [c, rows.filter((r) => r.category === c).reduce((n, r) => n + r.alone + r.helped + r.again + r.fresh, 0)]));
  await pick("exam-jlpt", `level-${level}`, "class-all");
  await p.getByTestId("info-2").click();
  const want = CATS.map((c) => (stock[level][c] ? num(stock[level][c]) : "Belum ada"));
  const same = await p.waitForFunction((want) => { const d = [...document.querySelectorAll("[data-testid=prep-rows] dd")].map((e) => e.textContent); return want.every((w, i) => d[i]?.startsWith(w)); }, want).then(() => true, () => false);
  ok(same, `N${level}: soal siap di lima kelas ${NAMES.map((n, i) => `${n} ${want[i]}`).join(", ")}`);
  await front();
}
await pick("level-3");
await shot(p, "semua-n3");
ok((await href()).startsWith("/exam/prep?exam=jlpt&level=3&class=all"), "Semua kelas N3");
for (const c of CATS) {
  await pick(`class-${c}`);
  ok((await href()).startsWith(`/exam/prep?exam=jlpt&level=3&class=${c}`), `${c}: ${await href()}`);
}
await pick("class-grammar");
await p.getByTestId("info-2").click();
ok(await has(p, "prep-rows", "文の文法１.*Di ujian 13 soal"), "susunan soal menulis jumlah di ujian per bentuk soal");
await front();
await p.getByTestId("exam-options").click();
await p.getByTestId("rules-source").click();
await p.getByTestId("setup-focus-weak").click();
await front();
ok(await p.locator("button[data-testid=setup-start]").isDisabled(), "belum disimpan: pintu terkunci");
await p.getByTestId("exam-options").click();
await p.getByTestId("rules-save").click();
await front();
await pick("amount-exam");
ok(await p.locator("button[data-testid=setup-start]").isVisible(), "pintunya tombol mulai, bukan tautan ke halaman lain");
await p.getByTestId("exam-options").click();
await p.getByTestId("setup-reset").click();
await front();
await pick("amount-10");
ok(await has(p, "setup-got", "^10 "), "jumlah soal mengikuti pilihan");
await shot(p, "grammar");
await p.locator("button[data-testid=setup-start]:not([disabled])").click();
await p.waitForURL(/\/exam\/study/);
await p.getByTestId("study-question").waitFor();
ok((await p.locator(".rb-numbers ol button").count()) === 10, "mulai langsung membuka 10 soal, tanpa halaman pengaturan kedua");
await p.goto(`${B}/exam?type=prep&level=3&category=grammar`);
await p.getByTestId("setup-start").waitFor();

// Level tanpa soal: jujur, dan jalan ke level terdekat yang sudah ada soalnya
const empty = [2, 1, 4, 5].find((l) => !stock[l].grammar);
if (empty) {
  await pick(`level-${empty}`);
  ok(await has(p, "setup-note", "[Bb]elum ada"), `N${empty}: tertulis belum ada soal`);
  await p.getByTestId("prep-instead").click();
  ok(await has(p, "ticket-name", "Grammar N\\d"), `berpindah ke level yang ada soalnya (${await p.getByTestId("ticket-name").innerText()})`);
}
await pick("exam-jft");
await p.getByTestId("exam-options").click();
ok(!(await p.getByTestId("pick-level-5").count()) && !(await p.getByTestId("pick-class-all").count()), "JFT: empat bagian, tanpa level");
await front();
for (const c of CATS.slice(1)) { await pick(`class-${c}`); ok((await href()) === `/exam/prep?exam=jft&class=${c}`, `JFT ${c}`); }
await shot(p, "jft");

// Saran dari simulasi terakhir di level yang sama (jawaban server ditiru)
const day = new Date().toISOString();
const s = await open(mine, "/exam");
const brief = { id: "00000000-0000-0000-0000-000000000001", kind: "mock", mode: "mock", title: "Simulasi", status: "submitted", level: 2, source: "mock", started_at: day, submitted_at: day, time_limit_seconds: null, total_questions: 10, answered: 10, correct_count: 6, estimated_result: null };
const part = (category, correct) => ({ category, section: null, total: 5, correct, answered: 5 });
await s.route("**/api/v1/practice/sessions?limit=100", (r) => r.fulfill({ json: [brief] }));
await s.route(`**/api/v1/practice/sessions/${brief.id}`, (r) => r.fulfill({ json: { ...brief, instant_feedback: false, remaining_seconds: null, config: {}, items: [], breakdown: [part("kanji", 4), part("reading", 2)] } }));
await s.goto(`${B}/exam?type=prep&level=2&open=rules`);
ok(await has(s, "prep-suggest", "Reading"), "saran kelas terlemah dari simulasi terakhir");
if (OUT) await s.getByTestId("exam-pick").screenshot({ path: `${OUT}/saran.png` });
await s.getByTestId("pick-level-3").click();
ok(await s.getByTestId("prep-suggest").waitFor({ state: "detached" }).then(() => true, () => false), "level lain: tanpa saran");

// Tiga bahasa dan lebar layar
const state = await mine.storageState();
for (const locale of ["id", "en", "ja"]) for (const width of [1440, 1024, 390, 360]) {
  const c = await context(locale, { viewport: { width, height: 844 }, storageState: state });
  const q = await c.newPage();
  await q.goto(`${B}/exam?type=prep&level=1&category=kanji&open=rules`);
  await q.getByTestId("rules-panel").waitFor();
  const bad = [];
  for (const id of ["amount-own", "class-all", "exam-jft"]) {
    await q.getByTestId(`pick-${id}`).click();
    await q.waitForTimeout(300);
    const r = await q.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      cut: [...document.querySelectorAll(".vs :is(h2, h3, p, button, a, dt, dd, li, b, span)")].filter((e) => !e.closest("[role=switch]") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 30)),
    }));
    if (r.over > 0 || r.cut.length) bad.push(`${id} ${JSON.stringify(r)}`);
  }
  ok(!bad.length, `${locale} ${width}px tanpa geser samping dan tanpa teks terpotong ${bad.join(" ")}`);
  if (OUT && (width === 1440 || width === 390)) {
    await q.getByTestId("pick-exam-jlpt").click();
    await q.getByTestId("pick-class-grammar").click();
    await q.waitForTimeout(600);
    await q.getByTestId("exam-pick").screenshot({ path: `${OUT}/${locale}-${width}.png` });
  }
  await c.close();
}
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
if (failed) { console.log(`${failed} gagal`); process.exit(1); }
