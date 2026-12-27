// E2E beranda "/" (docs/159): pita dan panel atas yang selalu terlihat, animasi kelas lima adegan, shinkansen, delapan program, papan
// yang bisa ditulisi, papan jadwal, contoh soal, kartu ujian, tanya Sensei, tiga bahasa, komputer dan ponsel.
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

const one = (s) => s.replace(/\s+/g, " ").trim();
/** Menulis goresan ke-n di papan dengan tetikus, mengikuti (atau sengaja melenceng dari) garis contohnya. */
const stroke = async (p, n, wrong = false) => {
  const pts = await p.getByTestId("ht-pad").evaluate((e, [n, wrong]) => {
    const path = e.querySelectorAll("path:not(.ht-guide)")[n], m = path.getScreenCTM(), l = path.getTotalLength();
    const line = Array.from({ length: 15 }, (_, i) => { const q = path.getPointAtLength((l * i) / 14).matrixTransform(m); return [q.x, q.y]; });
    return wrong ? line.reverse() : line;
  }, [n, wrong]);
  await p.mouse.move(...pts[0]);
  await p.mouse.down();
  for (const q of pts) await p.mouse.move(...q);
  await p.mouse.up();
};
const desktop = async () => {
  const p = await open(1440, 900);
  const at = (id) => p.getByTestId(id);
  ok(one(await p.locator("h1").innerText()) === "Kelas bahasa Jepang yang datang ke kamu.", "judul layar pertama");
  await shoot(p, "home-1440");
  ok((await wide(p)) === 0, "komputer: tidak ada geser samping");
  const dead = await p.evaluate(() => [...document.querySelectorAll('.lp a[href^="#"], .lp a[href^="/#"]')].map((a) => a.hash).filter((h) => !document.querySelector(h)));
  ok(!dead.length, `semua tautan di dalam halaman punya tujuan ${dead}`);
  // Teks terang hanya di atas bidang gelap: layar kelas, garis stasiun, gambar kartu, papan tulis, papan jadwal, biru ujian, tombol. Biru nila dan merah hanya di judul kuas
  const pale = await p.evaluate(() => [...document.querySelectorAll(".ht main *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && !e.closest("svg, .hc, .ht-line, .hp, .ht-board, .ht-led, .ht-exam, .ht-brush, .ht-cta, [aria-pressed=true]") && !["rgb(16, 19, 28)", "rgb(17, 17, 17)"].includes(getComputedStyle(e).color)).map((e) => `${e.className} ${getComputedStyle(e).color}`));
  ok(!pale.length, `teks hitam di bidang terang ${[...new Set(pale)]}`);
  ok(!/gratis|Rp ?\d|diskon|\d+ siswa/i.test(await p.locator("main").innerText()), "tanpa harga, potongan, atau jumlah siswa");
  // Pita promosi dan panel atas selalu terlihat
  for (const y of [0, 900, 3000]) {
    await p.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y);
    const [promo, header] = await p.evaluate(() => [".lp-promo", ".lp-header"].map((x) => document.querySelector(x).getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.bottom)]));
    ok(promo[0] === 0 && header[0] === promo[1], `digulung ${y}: pita dan panel atas tetap di tempatnya`);
  }
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  // Delapan program
  const programs = await p.locator(".ht-cards a").evaluateAll((e) => e.map((x) => x.getAttribute("href")));
  ok(programs.join() === "/course/introduce-to-japanese,/vocabulary,/kanji,/grammar,/practice/reading,/practice/choukai,/course/jlpt,/course/jft", "delapan program, termasuk persiapan JLPT dan JFT");
  // Animasi kelas dan shinkansen
  const scene = () => at("ht-scene").getAttribute("data-scene");
  const train = () => p.locator(".ht-run").evaluate((e) => e.getBoundingClientRect().left);
  const seen = [];
  for (let i = 1; i <= 5; i++) {
    await at(`ht-station-${i}`).click();
    seen.push(`${await scene()}${await p.locator(".ht-line [aria-current=step]").count()}`);
    // Semua isi adegan selesai muncul sebelum kereta tiba di stasiun berikutnya
    const late = await p.evaluate(() => {
      const end = (a) => a.effect.getComputedTiming().endTime;
      const all = document.getAnimations(), run = all.find((a) => a.animationName === "ht-go");
      return all.filter((a) => a.effect.target.closest(".hc") && end(a) > end(run) - 1500 && !["hc-first", "hc-typing"].includes(a.animationName)).map((a) => a.animationName);
    });
    ok(!late.length, `adegan ${i} selesai sebelum berganti ${late}`);
  }
  ok(seen.join() === "11,21,31,41,51", "lima stasiun membuka lima adegan");
  const from = await train();
  await p.waitForTimeout(600);
  ok((await train()) > from, "shinkansen berjalan");
  await p.locator(".ht-pause").click();
  await p.waitForTimeout(100);
  const stop = await train();
  await p.waitForTimeout(400);
  ok((await train()) === stop && (await p.locator(".ht-pause").getAttribute("aria-label")) === "Putar", "jeda menghentikan animasi dan kereta");
  await p.locator(".ht-pause").click();
  await p.evaluate(() => document.getAnimations().find((a) => a.animationName === "ht-go").finish());
  await p.waitForFunction(() => document.querySelector("[data-testid=ht-scene]").dataset.scene === "1");
  ok(true, "kereta tiba, adegan berikutnya dimulai");
  // Papan tulis
  await p.evaluate(() => (location.hash = "#jam1"));
  await p.waitForFunction(() => { const y = document.querySelector("#jam1").getBoundingClientRect().top, h = document.querySelector(".lp-header").getBoundingClientRect().bottom; return y > h - 12 && y < h + 24; });
  ok(true, "tautan #jam1 berhenti tepat di bawah panel atas");
  await at("ht-pad").scrollIntoViewIfNeeded();
  await stroke(p, 0, true);
  ok((await at("ht-say").innerText()).startsWith("Belum pas"), "goresan terbalik ditolak");
  for (const [i, n] of [[0, 3], [1, 4], [2, 6]]) {
    if (i) await p.locator(".ht-letters button").nth(i).click();
    for (let k = 0; k < n; k++) await stroke(p, k);
    ok((await p.locator("[data-testid=ht-pad] .is-done").count()) === n && !(await p.locator(".ht-dot").count()), `huruf ${"あ木休"[i]} selesai ditulis, ${n} goresan`);
  }
  await at("ht-redo").click();
  ok(!(await p.locator("[data-testid=ht-pad] .is-done").count()), "papan bisa dihapus");
  // Menit belajar, soal, kartu ujian, Sensei
  const lead = await at("ht-time-lead").innerText();
  await at("ht-min-45").click();
  ok((await at("ht-time-lead").innerText()) !== lead && (await at("ht-min-45").innerText()).includes("質問"), "45 menit: keterangannya berganti dan ada sesi tanya jawab");
  await p.locator(".ht-options button").nth(0).click();
  ok((await at("ht-why").innerText()).startsWith("Belum tepat") && (await p.locator(".ht-options .is-right").innerText()).includes("おくれて"), "jawaban salah menampilkan jawaban benar dan alasannya");
  await p.locator(".ht-options button").nth(1).click();
  ok((await at("ht-why").innerText()).startsWith("Benar"), "jawaban benar");
  await p.getByRole("button", { name: "N5", exact: true }).click();
  ok((await at("ht-ticket").innerText()).includes("Simulasi JLPT N5") && (await at("ht-exam-enter").getAttribute("href")) === "/exam?type=jlpt&level=5#pilih", "kartu ujian N5 membuka ruangnya");
  await p.getByRole("button", { name: "JFT", exact: true }).click();
  ok((await at("ht-exam-enter").getAttribute("href")).startsWith("/exam?type=jft") && (await at("ht-ticket").innerText()).includes("bukan ujian resmi"), "kartu ujian JFT");
  const said = await at("ht-answer").innerText();
  await p.locator(".ht-questions button").nth(1).click();
  ok((await at("ht-answer").innerText()) !== said, "pertanyaan lain, jawaban lain");
  ok((await at("lp-hero-start").getAttribute("href")) === "/register" && (await at("lp-cta").getAttribute("href")) === "/register", "tamu diarahkan ke pendaftaran");
  const calm = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await calm.goto(`${B}/`);
  await calm.getByTestId("landing-page").waitFor();
  ok((await calm.getByTestId("ht-scene").getByText("Saya ketiduran di kereta.").isVisible()) || (await calm.locator(".hc-example small").isVisible()), "setelan kurangi gerakan: adegan pertama tampil lengkap");
  ok(!(await calm.evaluate(() => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity).length)), "setelan kurangi gerakan: semua diam");
  await calm.close();
  await p.goto(`${B}/sources`);
  await p.getByTestId("sources").waitFor();
  const sources = await p.getByTestId("sources").innerText();
  ok(["KanjiVG", "Supertonic 3"].every((x) => sources.includes(x)) && !sources.includes("Mount Fuji"), "halaman Sumber & Lisensi terbuka untuk tamu");
  ok(p.url().endsWith("/sources"), "tamu tidak dialihkan ke login");
  await shoot(p, "sources");
};
/** Teks yang keluar dari layar atau terpotong kotaknya sendiri. */
const cut = (p) => p.evaluate(() => [...document.querySelectorAll(".ht main :is(h1, h2, h3, p, b, button, a, dt, dd, li, span)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest("[aria-hidden=true], .hc, .ht-rail, .ht-line button:not([aria-current])") && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && !e.closest(".ht-line") && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 30)}`));
const TITLES = { id: "Kelas bahasa Jepang yang datang ke kamu.", en: "The Japanese class that comes to you.", ja: "あなたのもとへ来る、日本語の教室。" };
const size = async (w, l) => {
  const p = await open(w, w < 800 ? 844 : 900, l, 2);
  await p.waitForFunction((t) => document.querySelector("h1").innerText.replace(/[\s\u2060]+/g, "") === t.replace(/\s+/g, ""), TITLES[l], { timeout: 5000 });
  const bad = await cut(p);
  // Isi layar kelas dan gambar kartu tidak keluar dari kotaknya
  for (let i = 1; i <= 5; i++) {
    await p.getByTestId(`ht-station-${i}`).click();
    bad.push(...(await p.evaluate(() => {
      document.getAnimations().filter((a) => a.effect.target.closest(".hc") && a.effect.getTiming().iterations === 1).forEach((a) => a.finish());
      const box = document.querySelector(".hc").getBoundingClientRect();
      const out = [...document.querySelectorAll(".hc-in p, .hc-in span, .hc-in b, .hc-in li, .hc-book > div")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > box.right + 1 || r.bottom > box.bottom + 1; });
      const chat = document.querySelector(".hc-chat"), book = [...document.querySelectorAll(".hc-book > div")];
      return [...out, ...(chat && chat.scrollHeight > chat.clientHeight + 1 ? [chat] : []), ...book.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)].map((e) => `adegan ${e.className || e.tagName} ${e.innerText.slice(0, 20)}`);
    })));
  }
  bad.push(...(await p.locator(".hp").evaluateAll((e) => e.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.className))));
  ok((await wide(p)) === 0 && !bad.length, `${l} ${w}: tanpa geser samping dan tulisan terpotong ${bad}`);
  await shoot(p, `home-${l}-${w}`);
  await p.context().close();
};
const sizes = async (l) => { for (const w of [320, 360, 390, 768, 1024, 1280]) await size(w, l); };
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
await Promise.all([desktop(), ...Object.keys(TITLES).map(sizes), ...(process.env.NO_LOGIN ? [] : [user()])]);
ok(!errors.length, `tidak ada galat halaman ${errors}`);
await browser.close();
