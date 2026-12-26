// E2E bagian Smart Exam Room yang sama di /course/jlpt dan /course/jft (docs/110, sejak docs/143 tidak lagi di beranda): siswa baru melihat contoh yang ditandai,
// siswa melihat simulasi terakhirnya sendiri dengan angka yang sama dengan API, kendali video ada di dalam layar dan
// menghilang saat diputar, 100 soal tetap muat di diagram, tiga bahasa, komputer dan ponsel.
// Membuat satu simulasi untuk akun E2E. Butuh backend dengan seed. SHOTS=folder untuk menyimpan screenshot.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const PAGES = ["/course/jlpt", "/course/jft"];

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const errors = [];
const context = async (locale, opts = {}) => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: SHOTS ? 2 : 1, ...opts });
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  return c;
};
const open = async (c, path) => {
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(`${path} ${e}`));
  await p.goto(B + path);
  await p.locator("[data-testid=er-panel]:not([aria-busy=true]):visible").waitFor();
  await p.locator("[data-testid=exam-room]:visible").scrollIntoViewIfNeeded();
  return p;
};
const at = (p, x) => p.locator(`[data-testid=${x}]:visible`);
/** Ukuran bagian dan teks yang keluar dari kartunya. */
const measure = (p) => p.evaluate(() => {
  const vis = (t) => [...document.querySelectorAll(`[data-testid=${t}]`)].find((e) => e.offsetParent);
  const box = (t) => vis(t).getBoundingClientRect();
  const panel = vis("er-panel"), b = panel.getBoundingClientRect();
  const out = [...panel.querySelectorAll("text, h3, h3 *, p, b, i, mark, circle")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < b.left - 1.5 || r.right > b.right + 1.5); }).map((e) => e.textContent.trim().slice(0, 30));
  const s = box("er-screen"), n = box("er-note");
  return { over: document.documentElement.scrollWidth - innerWidth, screen: [Math.round(s.width), Math.round(s.height)], panel: Math.round(b.width), gap: Math.round(Math.abs(n.bottom - b.bottom)), out };
});

// Siswa baru tanpa simulasi: contoh yang ditandai, tanpa tautan
const guest = await context("id");
ok((await guest.request.post(`${B}/api/v1/auth/register`, { data: { email: `siswa-er-${Date.now()}@example.com`, password: "Password123", display_name: "Siswa" } })).ok(), "siswa baru");
ok((await guest.request.post(`${B}/api/v1/programs/enroll`, { data: { program: "jlpt", full_name: "Siswa Uji", target_level: "N5", password: "Password123" } })).ok(), "program aktif");
const page = await open(guest, "/course/jlpt");
ok((await at(page, "er-source").innerText()) === "Contoh hasil" && !(await at(page, "er-panel").locator("a").count()), "siswa baru: contoh hasil ditandai dan tanpa tautan");
const text = await at(page, "er-panel").innerText();
ok(["Analitik Ujian", "Analisis Titik Lemah", "Pembahasan Ujian", "Rekomendasi Belajar"].every((x) => text.includes(x)) && !/\bAI\b/.test(text), "empat bagian, tanpa kata AI");
ok(!(await at(page, "er-bar").innerText()).match(/Putar/) && (await at(page, "er-play").getAttribute("aria-label")) === "Putar video dengan suara", "tombol putar hanya ikon");

// Kendali di dalam layar video
const inside = await page.evaluate(() => { const [s, b] = ["er-screen", "er-bar"].map((t) => document.querySelector(`[data-testid=${t}]`).getBoundingClientRect()); return b.top > s.top && b.bottom <= s.bottom + 0.5 && b.left >= s.left && b.right <= s.right + 0.5; });
ok(inside, "garis waktu di dalam layar video");
await at(page, "er-mute").click();
ok(await at(page, "er-video").evaluate((v) => v.muted), "suara bisa dimatikan");
await at(page, "er-mute").click();
if (await page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"'))) {
  await at(page, "er-play").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=er-video]").currentTime > 0.3);
  await page.mouse.move(5, 5);
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForFunction(() => getComputedStyle(document.querySelector("[data-testid=er-bar]")).opacity === "0", null, { timeout: 8000 });
  if (SHOTS) await at(page, "er-screen").screenshot({ path: `${SHOTS}/diputar.png` });
  await at(page, "er-screen").hover();
  await page.waitForFunction(() => getComputedStyle(document.querySelector("[data-testid=er-bar]")).opacity === "1");
  ok(true, "kendali menghilang saat diputar dan kembali saat kursor bergerak");
  await at(page, "er-seek").fill("20");
  await page.waitForFunction(() => document.querySelector("[data-testid=er-video]").currentTime >= 20);
  await at(page, "er-video").click({ position: { x: 300, y: 100 } });
  ok(await at(page, "er-video").evaluate((v) => v.paused), "garis waktu bisa digeser, ketuk video = jeda");
  await at(page, "er-play").click();
  await page.evaluate(() => { const v = document.querySelector("[data-testid=er-video]"); v.currentTime = v.duration - 0.2; });
  await page.waitForFunction(() => { const v = document.querySelector("[data-testid=er-video]"); return v.paused && v.currentTime === 0; });
  ok(true, "selesai diputar: kembali ke sampul");
  await at(page, "er-full").click();
  await page.waitForFunction(() => document.fullscreenElement?.dataset.testid === "er-screen");
  await at(page, "er-full").click();
  await page.waitForFunction(() => !document.fullscreenElement);
  ok(true, "layar penuh dibuka dan ditutup");
} else console.log("- Chromium ini tanpa H.264, pemutaran dilewati");

// Siswa dengan simulasi sendiri
const mine = await context("id");
const login = await mine.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
ok(login.ok(), "login");
const api = async (path, data) => { const r = await mine.request.post(`${B}/api/v1/practice${path}`, { data }); if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`); return r.json(); };
let s = await api("/mock", { level: 1, scale: "full", include_unleveled: true, include_unverified_keys: true, ai_analysis: false });
for (;;) {
  const i = s.timer?.current ?? 0;
  const now = s.items.filter((x) => !s.timer || s.timer.sections[i].categories.includes(x.category));
  for (const q of now.slice(1)) await api(`/sessions/${s.id}/answers`, { question_id: q.question_id, option_id: q.options[1].id });
  if (!s.timer || i >= s.timer.sections.length - 1) break;
  s = await api(`/sessions/${s.id}/next-section`, {});
}
s = await api(`/sessions/${s.id}/submit`, {});
const missed = s.items.filter((i) => !i.answer?.is_correct).length;
const part = s.breakdown.find((b) => b.category === "grammar");

for (const path of PAGES) {
  const p = await open(mine, path);
  const jft = path === "/course/jft";
  const label = await at(p, "er-panel").locator("svg").nth(0).getAttribute("aria-label");
  if (jft) ok((await at(p, "er-source").innerText()) === "Contoh hasil", `${path}: belum ada simulasi JFT, contoh ditandai`);
  else {
    ok(label.includes(`Bunpou ${Math.round((part.correct / part.total) * 100)}%`) && label.includes("Choukai belum diuji"), `${path}: analitik sama dengan API (${label})`);
    ok((await at(p, "er-panel").locator("svg").nth(1).locator('circle[fill="#c71925"]:not([fill-opacity])').count()) === missed, `${path}: ${missed} titik salah sama dengan API`);
    const links = await at(p, "er-panel").locator("a").evaluateAll((e) => e.map((x) => x.getAttribute("href")));
    ok(links[0] === `/mock-exam/session/${s.id}` && links.length === 4 && links[3] === "/exam?type=jlpt&level=1#pilih", `${path}: pembahasan dan tiga langkah terbuka (${links.join(" ")})`);
  }
  const m = {};
  for (const w of [1728, 1440, 1280, 1024, 768, 390]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(150);
    m[w] = await measure(p);
    ok(m[w].over <= 0 && !m[w].out.length, `${path} ${w}px ${JSON.stringify(m[w])}`);
    if (SHOTS && [1440, 1024, 390].includes(w)) await at(p, "exam-room").screenshot({ path: `${SHOTS}/${path.slice(8)}-${w}.png` });
  }
  PAGES[path] = JSON.stringify([m[1440].screen, m[1440].panel, m[390].screen]);
  await p.close();
}
ok(new Set(PAGES.map((x) => PAGES[x])).size === 1, `ukuran sama di dua halaman ${PAGES["/course/jlpt"]}`);

// 100 soal dan kalimat panjang tetap muat
const big = await context("id", { storageState: await mine.storageState() });
await big.route(`**/api/v1/practice/sessions/${s.id}`, async (r) => {
  const j = await (await r.fetch()).json();
  const cats = ["kanji", "vocabulary", "grammar", "reading", "listening"], types = ["orthography", "context", "sentence_order", "comprehension", "listening_point"];
  j.items = Array.from({ length: 100 }, (_, i) => ({ ...j.items[i % j.items.length], question_id: `q${i}`, position: i + 1, category: cats[i % 5], question_type: types[i % 5], stem_ja: "長年の地道な研究と多くの人の協力が（　　）、ついに新しい薬が完成したという知らせが届いた。", explanation: "Penjelasan panjang. ".repeat(20), answer: { ...j.items[i % j.items.length].answer, is_correct: i % 5 !== 2 && i % 3 > 0 } }));
  await r.fulfill({ json: j });
});
for (const w of [1440, 390]) {
  const p = await open(big, "/course/jlpt");
  await p.setViewportSize({ width: w, height: 900 });
  await p.waitForTimeout(150);
  const m = await measure(p);
  ok(!m.out.length && m.over <= 0, `100 soal ${w}px ${JSON.stringify(m)}`);
  if (SHOTS) await at(p, "er-panel").screenshot({ path: `${SHOTS}/100-soal-${w}.png` });
}

for (const [l, title] of [["en", "Weak Point Analysis"], ["ja", "弱点の分析"]]) {
  const c = await context(l, { colorScheme: "dark", storageState: await mine.storageState() });
  for (const w of [1440, 390]) {
    const p = await open(c, "/course/jlpt");
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(150);
    const m = await measure(p);
    ok((await at(p, "er-panel").innerText()).includes(title) && !m.out.length && m.over <= 0, `bahasa ${l} ${w}px ${JSON.stringify(m)}`);
    if (SHOTS) await at(p, "exam-room").screenshot({ path: `${SHOTS}/${l}-${w}.png` });
  }
}
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
