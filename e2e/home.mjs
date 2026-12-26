// E2E beranda "/" (docs/143): kota dan kereta, video pembuka, papan yang bisa ditulisi, contoh soal, kartu ujian, tanya Sensei,
// tiga bahasa, komputer dan ponsel.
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
  // Teks terang hanya di atas bidang gelap: papan tulis, biru ujian, langit Fuji, tombol
  const pale = await p.evaluate(() => [...document.querySelectorAll(".ht main *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && !e.closest("svg, .ht-board, .ht-exam, .ht-close, .ht-cta, .ht-plan, [aria-pressed=true]") && !["rgb(16, 19, 28)", "rgb(17, 17, 17)"].includes(getComputedStyle(e).color)).map((e) => `${e.className} ${getComputedStyle(e).color}`));
  ok(!pale.length, `teks hitam di bidang terang ${[...new Set(pale)]}`);
  ok(!/gratis|Rp ?\d|diskon|\d+ siswa/i.test(await p.locator("main").innerText()), "tanpa harga, potongan, atau jumlah siswa");
  const train = () => p.locator(".ht-train").evaluate((e) => e.getBoundingClientRect().left);
  const from = await train();
  await p.waitForTimeout(400);
  ok(from !== (await train()), "kereta berjalan");
  // Video pembuka
  ok((await at("ht-film-play").getAttribute("aria-label")).includes("1 menit 12 detik"), "lama video tertulis");
  if (await p.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'))) {
    await at("ht-film-play").click();
    await p.waitForFunction(() => { const v = document.querySelector("[data-testid=ht-film]"); return v?.currentTime > 0.3 && !v.muted && v.controls; }, null, { timeout: 15000 });
    ok(true, "video pembuka berputar dengan suara");
    for (const slot of ["home-classroom", "home-exam"]) {
      await at(`ht-clip-${slot}`).scrollIntoViewIfNeeded();
      await p.waitForFunction((s) => { const v = document.querySelector(`[data-testid=ht-clip-${s}]`); return v.currentTime > 0.2 && v.muted; }, slot, { timeout: 15000 });
      const pause = p.locator(`.ht-clip:has([data-testid=ht-clip-${slot}]) button`);
      await pause.click();
      ok((await at(`ht-clip-${slot}`).evaluate((v) => v.paused)) && (await pause.getAttribute("aria-label")) === "Putar", `rekaman ${slot} berputar sendiri dan bisa dijeda`);
    }
  } else console.log("- Chromium ini tanpa H.264, pemutaran dilewati");
  // Papan tulis
  await at("ht-write").click();
  await p.waitForFunction(() => Math.abs(document.querySelector("#jam1").getBoundingClientRect().top) < 140);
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
  const plan = () => p.locator(".ht-plan").innerText();
  const ten = await plan();
  await at("ht-min-45").click();
  ok((await plan()) !== ten && (await p.locator(".ht-time img.is-on").getAttribute("src")).includes("room"), "45 menit: susunan dan gambarnya berganti");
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
  ok(!(await calm.evaluate(() => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity).length)), "setelan kurangi gerakan: semua diam");
  await calm.close();
  await p.goto(`${B}/sources`);
  await p.getByTestId("sources").waitFor();
  const sources = await p.getByTestId("sources").innerText();
  ok(["KanjiVG", "Mount Fuji", "Momiji", "Supertonic 3"].every((x) => sources.includes(x)), "halaman Sumber & Lisensi terbuka untuk tamu");
  ok(p.url().endsWith("/sources"), "tamu tidak dialihkan ke login");
  await shoot(p, "sources");
};
/** Teks yang keluar dari layar atau terpotong kotaknya sendiri. */
const cut = (p) => p.evaluate(() => [...document.querySelectorAll(".ht main :is(h1, h2, h3, p, b, button, a, dt, dd, li, span)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest(".ht-sensei, [aria-hidden=true]:not(.ht-plan)") && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 30)}`));
const TITLES = { id: "Kelas bahasa Jepang yang datang ke kamu.", en: "The Japanese class that comes to you.", ja: "あなたのもとへ来る、日本語の教室。" };
const size = async (w, l) => {
  const p = await open(w, w < 800 ? 844 : 900, l, 2);
  await p.waitForFunction((t) => document.querySelector("h1").innerText.replace(/[\s\u2060]+/g, "") === t.replace(/\s+/g, ""), TITLES[l], { timeout: 5000 });
  const bad = await cut(p);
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
