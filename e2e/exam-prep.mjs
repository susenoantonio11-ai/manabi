// E2E kartu Persiapan di Smart Exam Room (docs/126): pilihan muncul di tempat, angkanya sama dengan API, tujuan setiap tombol
// benar-benar terbuka, waktu terbawa ke halaman depan kelas, saran dari simulasi terakhir, tamu, tiga bahasa, dan lebar layar.
// Butuh akun admin lokal. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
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

// Angka sama dengan API di semua level
const levels = (await get("/jlpt/overview")).levels;
for (const { level, ...l } of levels) {
  await pick(`level-${level}`);
  await pick("class-all");
  const want = [["kanji", l.kanji_mastered, l.kanji_total, "kanji"], ["vocabulary", l.vocab_mastered, l.vocab_total, "kata"], ["grammar", l.grammar_mastered, l.grammar_total, "pola"]];
  const bad = [];
  for (const [c, a, b, unit] of want) if (!(await has(p, `prep-row-${c}`, b ? `^${num(a)} dari ${num(b)} ${unit}`.replaceAll(".", "\\.") : "Belum ada materi"))) bad.push(c);
  ok(!bad.length && (await has(p, "prep-row-reading", "bacaan")) && (await has(p, "prep-row-listening", "percakapan")), `N${level}: isi lima kelas dari data siswa ${bad.join()}`);
}
await shot(p, "semua-n1");

// Setiap pilihan membuka isinya
const reach = async (name, check) => {
  const to = await href();
  const q = await mine.newPage();
  const r = await q.goto(`${B}${to}`);
  const good = r.status() < 400 && (await check(q).then(() => true, () => false));
  ok(good, `${name} -> ${to}`);
  await q.close();
};
const front = (n) => async (q) => {
  await q.waitForFunction((x) => [...document.querySelectorAll("button[aria-pressed=true]")].some((b) => b.offsetParent && b.textContent.trim().startsWith(String(x))), n);
};
await pick("level-3");
for (const c of ["kanji", "vocabulary", "grammar", "reading", "listening"]) {
  await pick(`class-${c}`);
  await pick("way-lesson");
  await pick("minutes-45");
  await has(p, "prep-rows", "Berikutnya");
  ok((await href()).includes("minutes=45") && (await href()).includes("level=3"), `${c}: level dan waktu ada di alamatnya`);
  await reach(`${c}: halaman depan kelas dengan 45 menit`, front(45));
  await pick("way-drill");
  for (const d of [0, 1, 2]) {
    await pick(`drill-${d}`);
    const drill = new URL(await href(), B).searchParams.get("drill");
    await reach(`${c}: ${await p.getByTestId(`pick-drill-${d}`).innerText()}`, (q) => q.waitForFunction((x) => [...document.querySelectorAll(`[data-testid$="-drill-${x}"]`)].some((e) => e.offsetParent && e.getAttribute("aria-pressed") === "true"), drill));
  }
}
await shot(p, "latihan");
await pick("class-all");
for (const d of [0, 1, 2]) { await pick(`drill-${d}`); ok(/^\/practice\/start\?.*level=3/.test(await href()), `Semua: latihan ${d} ${await href()}`); }

// Soal ujian: jumlahnya dari katalog, tujuannya Ruang Belajar (docs/127). Kosong = jalan lain, akun official tetap bisa masuk
await pick("way-exam");
for (const level of [3, 1]) {
  await pick(`level-${level}`);
  const counts = {};
  for (const m of (await get(`/learning-materials/catalog?level=${level}`)).materials) for (const [c, n] of Object.entries(m.category_counts)) counts[c] = (counts[c] ?? 0) + n;
  for (const c of ["kanji", "reading"]) {
    await pick(`class-${c}`);
    const n = counts[c] ?? 0;
    ok(await has(p, "setup-minutes", n ? `^${n} soal` : "Belum ada"), `N${level} ${c}: ${n} soal siap`);
    ok((await p.getByTestId("setup-start").isEnabled()) && (await href()) === `/exam/study?exam=jlpt&level=${level}&class=${c}` && (n > 0 || (await p.getByTestId("prep-instead").isVisible())), `N${level} ${c}: tombol sesuai jumlah soalnya`);
  }
}
await shot(p, "soal-ujian");
if (await p.getByTestId("prep-instead").count()) {
  await p.getByTestId("prep-instead").click();
  ok((await p.getByTestId("pick-way-drill").getAttribute("aria-pressed")) === "true", "Pakai Latihan dulu berpindah ke Latihan");
}

// JFT: tanpa level, pertemuan berikutnya, dan Choukai yang belum punya audio
await pick("exam-jft");
await pick("way-lesson");
ok(!(await p.getByTestId("pick-level-5").count()), "JFT: tanpa pilihan level");
for (const c of ["kanji", "vocabulary", "grammar", "reading"]) {
  await pick(`class-${c}`);
  ok(await has(p, "prep-rows", "0 dari \\d+ pertemuan.*Pertemuan 1"), `JFT ${c}: pertemuan berikutnya`);
  await reach(`JFT ${c}`, front(45));
}
await shot(p, "jft");
await pick("way-drill");
await reach("JFT: latihan", (q) => q.waitForFunction(() => [...document.querySelectorAll("[role=tab][aria-selected=true]")].some((e) => e.offsetParent && /Latihan/.test(e.textContent))));
await pick("class-listening");
ok((await has(p, "setup-note", "Audio Choukai JFT belum ada")) && (await p.getByTestId("setup-start").isDisabled()), "JFT Choukai: jujur belum ada audio");
await p.getByTestId("prep-instead").click();
ok((await p.getByTestId("ticket-name").innerText()) === "Choukai N5", "Pakai Choukai N5 dulu");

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
ok(/reading\/class/.test(await s.getByTestId("setup-start").getAttribute("href")), "Semua: tombolnya mulai dari kelas terlemah");
if (OUT) await s.getByTestId("exam-pick").screenshot({ path: `${OUT}/saran.png` });
await s.getByTestId("pick-level-3").click();
ok(!(await s.getByTestId("prep-suggest").count()), "level lain: tanpa saran");

// Tiga bahasa dan lebar layar
const state = await mine.storageState();
for (const locale of ["id", "en", "ja"]) for (const width of [1440, 1024, 390, 360]) {
  const c = await context(locale, { viewport: { width, height: 844 }, storageState: state });
  const q = await open(c, "/exam?type=prep&level=1&category=kanji");
  await q.getByTestId("prep-rows").locator(".ec-meter").waitFor();
  const bad = [];
  for (const id of ["way-lesson", "way-drill", "way-exam", "class-all", "way-lesson"]) {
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
    await q.getByTestId("pick-class-kanji").click();
    await q.waitForTimeout(600);
    await q.getByTestId("exam-pick").screenshot({ path: `${OUT}/${locale}-${width}.png` });
  }
  await c.close();
}
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
if (failed) { console.log(`${failed} gagal`); process.exit(1); }
