// E2E kartu Persiapan di Smart Exam Room (docs/126, docs/129): pilihan muncul di tempat, angkanya sama dengan API, semuanya terbawa
// ke halaman persiapan, level tanpa soal punya jalan lain, saran dari simulasi terakhir, tamu, tiga bahasa, dan lebar layar.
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
const open = async (c, path) => { const p = await c.newPage(); await p.goto(`${B}${path}`); await p.getByTestId("exam-ticket").waitFor(); return p; };
const has = (p, id, re) => p.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(`[data-testid="${i}"]`)?.textContent ?? ""), [id, re]).then(() => true, () => false);
const shot = (p, name) => OUT && p.getByTestId("exam-pick").screenshot({ path: `${OUT}/${name}.png` });

// Tamu melihat pilihan dan isi kartunya, tombolnya menuju login
const guest = await context("id");
const g = await open(guest, "/exam?type=prep&level=3");
ok((await has(g, "ticket-name", "^Semua kelas N3$")) && (await has(g, "setup-note", "aktifkan program")), "tamu: kartu N3 terlihat dengan alasan tertulis");
ok(/^\/login/.test(await g.getByTestId("setup-start").getAttribute("href")), "tamu: tombolnya menuju login");

const mine = await context("id");
const login = await mine.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
ok(login.ok(), "login");
const get = async (path) => (await mine.request.get(`${B}/api/v1${path}`)).json();
const p = await open(mine, "/exam");
const pick = (id) => p.getByTestId(`pick-${id}`).click();
const href = () => p.getByTestId("setup-start").getAttribute("href");
const num = (n) => n.toLocaleString("id-ID");
await pick("act-prep");
ok((await p.locator("#ec-pick-title").innerText()) === "Hari ini mau belajar apa?", "Persiapan mengganti judul dan pilihannya di tempat");

// Jumlah soal sama dengan API di semua level, dan tombolnya membawa pilihannya ke halaman persiapan
const CATS = ["kanji", "vocabulary", "grammar", "reading", "listening"];
const stock = {};
for (const level of [5, 4, 3, 2, 1]) {
  const rows = (await get(`/practice/prep?exam=jlpt&level=${level}`)).rows;
  stock[level] = Object.fromEntries(CATS.map((c) => [c, rows.filter((r) => r.category === c).reduce((n, r) => n + r.alone + r.helped + r.again + r.fresh, 0)]));
  await pick(`level-${level}`);
  await pick("class-all");
  const bad = [];
  for (const c of CATS) if (!(await has(p, `prep-row-${c}`, stock[level][c] ? `^${num(stock[level][c])} soal`.replaceAll(".", "\\.") : "^Belum ada"))) bad.push(c);
  ok(!bad.length, `N${level}: soal siap di lima kelas ${JSON.stringify(stock[level])} ${bad.join()}`);
}
await pick("level-3");
await shot(p, "semua-n3");
ok((await href()) === "/exam/prep?exam=jlpt&level=3&class=all", "Semua kelas N3");
for (const c of CATS) {
  await pick(`class-${c}`);
  ok((await href()) === `/exam/prep?exam=jlpt&level=3&class=${c}`, `${c}: ${await href()}`);
}
await pick("class-grammar");
ok(await has(p, "prep-rows", "文の文法１.*Di ujian 13 soal"), "kartu menulis jumlah soal di ujian per bentuk soal");
await p.getByTestId("exam-options").click();
await p.getByTestId("setup-focus-weak").click();
ok(!(await href().catch(() => null)) && (await p.getByTestId("setup-start").isDisabled()), "belum disimpan: kartu terkunci");
await p.getByTestId("rules-save").click();
await pick("amount-exam");
ok((await href()).endsWith("&take=weak&count=exam"), "bentuk soal dan banyaknya terbawa");
await p.getByTestId("setup-reset").click();
await p.getByTestId("exam-options").click();
await pick("amount-10");
ok((await p.getByTestId("setup-count").innerText()) === "10", "jumlah soal di kartu mengikuti pilihan");
await shot(p, "grammar");
const q0 = await mine.newPage();
await q0.goto(`${B}${await href()}`);
await q0.getByTestId("prep-page").waitFor();
ok((await q0.getByTestId("count-10").getAttribute("aria-pressed")) === "true", "halaman persiapan terbuka dengan 10 soal");
await q0.close();

// Level tanpa soal: jujur, dan jalan ke level terdekat yang sudah ada soalnya
await pick("level-2");
ok(await has(p, "setup-note", "[Bb]elum ada"), "N2: tertulis belum ada soal");
await p.getByTestId("prep-instead").click();
ok((await p.getByTestId("ticket-name").innerText()) === "Grammar N3", "berpindah ke level yang ada soalnya");
await pick("exam-jft");
ok(!(await p.getByTestId("pick-level-5").count()) && !(await p.getByTestId("pick-class-all").count()), "JFT: empat bagian, tanpa level");
for (const c of CATS.slice(1)) { await pick(`class-${c}`); ok((await href()) === `/exam/prep?exam=jft&class=${c}&count=10`, `JFT ${c}`); }
await shot(p, "jft");

// Jalan ke ujian berpindah kegiatan di kartu yang sama
await p.getByTestId("prep-road-class").click();
ok((await p.getByTestId("pick-act-class").getAttribute("aria-pressed")) === "true", "Jalan ke ujian membuka Ujian kelas");

// Saran dari simulasi terakhir di level yang sama (jawaban server ditiru)
const day = new Date().toISOString();
const s = await open(mine, "/exam");
const brief = { id: "00000000-0000-0000-0000-000000000001", kind: "mock", mode: "mock", title: "Simulasi", status: "submitted", level: 2, source: "mock", started_at: day, submitted_at: day, time_limit_seconds: null, total_questions: 10, answered: 10, correct_count: 6, estimated_result: null };
const part = (category, correct) => ({ category, section: null, total: 5, correct, answered: 5 });
await s.route("**/api/v1/practice/sessions?limit=100", (r) => r.fulfill({ json: [brief] }));
await s.route(`**/api/v1/practice/sessions/${brief.id}`, (r) => r.fulfill({ json: { ...brief, instant_feedback: false, remaining_seconds: null, config: {}, items: [], breakdown: [part("kanji", 4), part("reading", 2)] } }));
await s.goto(`${B}/exam?type=prep&level=2`);
ok(await has(s, "prep-suggest", "Disarankan Reading"), "saran kelas terlemah dari simulasi terakhir");
if (OUT) await s.getByTestId("exam-pick").screenshot({ path: `${OUT}/saran.png` });
await s.getByTestId("pick-level-3").click();
ok(!(await s.getByTestId("prep-suggest").count()), "level lain: tanpa saran");

// Tiga bahasa dan lebar layar
const state = await mine.storageState();
for (const locale of ["id", "en", "ja"]) for (const width of [1440, 1024, 390, 360]) {
  const c = await context(locale, { viewport: { width, height: 844 }, storageState: state });
  const q = await open(c, "/exam?type=prep&level=1&category=kanji");
  await q.getByTestId("prep-rows").waitFor();
  const bad = [];
  for (const id of ["amount-own", "class-all", "exam-jft"]) {
    await q.getByTestId(`pick-${id}`).click();
    await q.waitForTimeout(300);
    const r = await q.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      cut: [...document.querySelectorAll("#pilih :is(h2, h3, p, button, a, dt, dd, li, b, span)")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 30)),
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
