// E2E beranda "/" (docs/107): lima pelajaran bisa dicoba tanpa daftar, tiga bahasa, komputer dan ponsel, video dari Kelola Video.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const errors = [];
const open = async (width, height, locale = "id", scale = 1) => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: SHOTS ? scale : 1 });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${B}/`);
  await page.getByTestId("landing-page").waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const shoot = async (page, name) => {
  if (!SHOTS) return;
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } scrollTo(0, 0); });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

const desktop = async () => {
  const p = await open(1440, 900);
  const at = (id) => p.getByTestId(id);
  await p.waitForTimeout(300);
  ok((await p.locator("h1").innerText()).replace(/\s+/g, " ").trim() === "Kelas pertamamu dimulai sekarang.", "judul layar pertama");
  await shoot(p, "home-1440");
  ok((await wide(p)) === 0, "komputer: tidak ada geser samping");
  const dead = await p.evaluate(() => [...document.querySelectorAll('.hm a[href*="#"]')].map((a) => a.hash).filter((h) => !document.querySelector(h)));
  ok(!dead.length, `semua tautan di dalam halaman punya tujuan ${dead}`);
  const color = await p.evaluate(() => [...document.querySelectorAll(".hm main *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && !e.closest("svg, .hm-pts, .hm-join, .hm-cta, .er-bar, .er-path i, .is-black") && getComputedStyle(e).color !== "rgb(17, 17, 17)").map((e) => `${e.className} ${getComputedStyle(e).color}`));
  ok(!color.length, `teks hitam ${[...new Set(color)]}`);
  ok((await at("hm-stamps").innerText()) === "0 dari 5", "kartu hadir masih kosong");
  const circles = () => p.locator(".hm-attend a > span").allInnerTexts().then((t) => t.join(""));
  ok((await circles()) === "聞書覚読試", "lingkaran kartu hadir memuat kanji tiap pelajaran");
  // Goresan 行 benar-benar bergerak (dibaca dari gaya yang terpakai, karena pemadat CSS produksi pernah mematikannya)
  const ink = (pg) => pg.evaluate(() => [...document.querySelectorAll(".hm-ink")].map((e) => { const c = getComputedStyle(e); return `${c.strokeDashoffset} ${c.opacity}`; }).join());
  const inkMoves = async (pg) => { const a = await ink(pg); await pg.waitForTimeout(700); const b = await ink(pg); await pg.waitForTimeout(1300); return a !== b || b !== (await ink(pg)); };
  await at("hm-kanji-toggle").scrollIntoViewIfNeeded();
  ok(await inkMoves(p), "goresan kanji bergerak tanpa diklik");
  await at("hm-kanji-toggle").click();
  ok(!(await inkMoves(p)), "goresan kanji berhenti saat dijeda");
  await at("hm-kanji-toggle").click();
  const calm = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await calm.goto(`${B}/`, { waitUntil: "networkidle" });
  ok(!(await inkMoves(calm)), "setelan kurangi gerakan: kanji diam");
  await calm.getByTestId("hm-kanji-toggle").click();
  ok(await inkMoves(calm), "setelan kurangi gerakan: kanji bergerak setelah ditekan putar");
  await calm.close();
  // Kartu kotoba berjalan sendiri: 10 kata, berbalik, pindah kata
  await at("hm-card").scrollIntoViewIfNeeded();
  ok((await p.locator(".hm-words button").count()) === 10, "sepuluh kosakata");
  const first = await p.locator(".hm-word").innerText();
  await p.waitForFunction((w) => document.querySelector(".hm-word").innerText !== w, first, { timeout: 15000 });
  ok(true, "kartu berpindah kata tanpa diklik");
  await at("hm-card-toggle").click();
  const held = await p.locator(".hm-word").innerText();
  await p.waitForTimeout(4500);
  ok((await p.locator(".hm-word").innerText()) === held, "kartu berhenti saat dijeda");
  for (let i = 0; i < 10; i++) { await at("hm-know").click(); await p.waitForTimeout(230); }
  ok((await at("hm-known").innerText()) === "10 dari 10 hafal" && (await p.locator(".hm-word").innerText()) === "合格", "semua kata hafal");
  // Berita: hiragana, arti, suara
  await at("hm-furi").click();
  ok(!(await p.locator(".hm-line ruby rt").count()), "hiragana disembunyikan");
  await at("hm-meaning").click();
  ok(!(await p.getByText("Menjelang pembukaan resmi").count()), "arti disembunyikan");
  // Video: hanya satu yang berbunyi
  await at("er-play").click();
  await p.waitForFunction(() => document.querySelector("[data-testid=er-video]").currentTime > 0.3, null, { timeout: 15000 });
  await at("er-seek").fill("20.4");
  await p.waitForFunction(() => document.querySelector("[data-testid=er-video]").currentTime >= 20.3, null, { timeout: 15000 });
  ok(true, "video Smart Exam Room berputar dan garis waktunya bisa digeser");
  await at("hm-lesson-play").click();
  await p.waitForFunction(() => { const v = document.querySelector("[data-testid=hm-lesson-video]"); return v.currentTime > 0.3 && document.querySelector("[data-testid=er-video]").paused; }, null, { timeout: 15000 });
  ok((await at("hm-cue").innerText()) === "Konnichiwa, saya Manabi Sensei.", "subtitle mengikuti video, video lain berhenti");
  await p.getByLabel("Posisi video").first().fill("45");
  await p.waitForFunction(() => document.querySelector("[data-testid=hm-stamps]").innerText === "5 dari 5", null, { timeout: 20000 }).catch(() => {});
  await p.locator("#jam2").scrollIntoViewIfNeeded();
  await p.locator(".hm-write").scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelector("[data-testid=hm-stamps]").innerText === "5 dari 5", null, { timeout: 12000 });
  ok((await circles()) === "済済済済済", "lima cap hadir setelah semua pelajaran dicoba");
  await p.reload();
  await p.waitForFunction(() => document.querySelector("[data-testid=hm-stamps]").innerText === "5 dari 5");
  ok((await circles()) === "済済済済済", "cap hadir tetap ada setelah halaman dimuat ulang");
  ok((await p.getByTestId("lp-cta").getAttribute("href")) === "/register", "tamu diarahkan ke pendaftaran");
  await p.goto(`${B}/sources`);
  await p.getByTestId("sources").waitFor();
  ok((await p.getByTestId("sources").getByRole("listitem").count()) === 8, "halaman Sumber & Lisensi terbuka untuk tamu");
  ok(p.url().endsWith("/sources"), "tamu tidak dialihkan ke login");
  await shoot(p, "sources");
};
const phone = async () => {
  for (const w of [320, 390, 768, 1024]) { const p = await open(w, 844, "id", 2); ok((await wide(p)) === 0, `lebar ${w}: tidak ada geser samping`); if (w === 390) await shoot(p, "home-390"); await p.context().close(); }
};
const langs = async () => {
  for (const [l, title] of [["en", "Your first class starts now."], ["ja", "最初の授業は、 今ここから。"]]) {
    const p = await open(l === "ja" ? 1440 : 1280, 900, l);
    await p.waitForFunction((t) => document.querySelector("h1").innerText.replace(/\s+/g, " ").trim() === t, title, { timeout: 5000 });
    ok(true, `bahasa ${l}`);
    ok((await wide(p)) === 0, `bahasa ${l}: tidak ada geser samping`);
    await shoot(p, `home-${l}`);
    const m = await open(390, 844, l);
    await m.waitForFunction((t) => document.querySelector("h1").innerText.replace(/\s+/g, " ").trim() === t, title, { timeout: 5000 });
    await m.getByTestId("er-video").scrollIntoViewIfNeeded();
    const gap = await m.evaluate(() => document.querySelector("[data-testid=er-note]").getBoundingClientRect().bottom - document.querySelector("[data-testid=er-video]").getBoundingClientRect().top);
    ok(gap < 500, `bahasa ${l} di ponsel: keterangan ujian terlihat bersama videonya (${Math.round(gap)}px)`);
    ok((await wide(m)) === 0, `bahasa ${l} di ponsel: tidak ada geser samping`);
  }
};
const user = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const p = await ctx.newPage();
  const r = await p.request.post(`${B}/api/v1/auth/register`, { data: { email: `siswa-home-${Date.now()}@example.com`, password: "Password123", display_name: "Siswa" } });
  ok(r.ok(), "akun uji masuk");
  await p.goto(`${B}/`);
  await p.getByTestId("lp-welcome-back").waitFor();
  ok((await p.getByTestId("lp-hero-start").getAttribute("href")) === "/#program", "siswa tanpa program diarahkan ke daftar program");
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-user.png` });
};
await Promise.all([desktop(), phone(), langs(), ...(process.env.NO_LOGIN ? [] : [user()])]);
ok(!errors.length, `tidak ada galat halaman ${errors}`);
await browser.close();
