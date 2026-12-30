// E2E beranda "/" (docs/159): pita dan panel atas yang selalu terlihat, animasi kelas lima adegan, shinkansen pembawa ajakan (docs/164), delapan program (docs/216), papan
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
  // Tombol dan pergantian adegan baru hidup sesudah React terpasang
  await page.waitForFunction(() => Object.keys(document.querySelector(".ht-clock") ?? {}).some((k) => k.startsWith("__react")));
  return page;
};
/** Mengakhiri adegan sekarang, seperti saat waktunya habis. */
const next = async (page) => {
  const now = await page.getByTestId("ht-scene").getAttribute("data-scene");
  await page.evaluate(() => document.getAnimations().find((a) => a.animationName === "ht-clock").finish());
  await page.waitForFunction((n) => document.querySelector("[data-testid=ht-scene]").dataset.scene !== n, now);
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
  // Teks terang hanya di atas bidang gelap: layar kelas, gambar kartu, papan tulis, papan jadwal, biru ujian, tombol. Biru nila dan merah hanya di judul kuas
  const pale = await p.evaluate(() => [...document.querySelectorAll(".ht main *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && !e.closest("svg, .hc, .hp, .ht-board, .ht-led, .ht-exam, .ht-brush, .ht-cta, .ht-row, [aria-pressed=true]") && !["rgb(16, 19, 28)", "rgb(17, 17, 17)"].includes(getComputedStyle(e).color)).map((e) => `${e.className} ${getComputedStyle(e).color}`));
  ok(!pale.length, `teks hitam di bidang terang ${[...new Set(pale)]}`);
  ok(!/gratis|Rp ?\d|diskon|\d+ siswa/i.test(await p.locator("main").innerText()), "tanpa harga, potongan, atau jumlah siswa");
  // Pita promosi dan panel atas selalu terlihat
  for (const y of [0, 900, 3000]) {
    await p.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y);
    const [promo, header] = await p.evaluate(() => [".lp-promo", ".lp-header"].map((x) => document.querySelector(x).getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.bottom)]));
    ok(promo[0] === 0 && header[0] === promo[1], `digulung ${y}: pita dan panel atas tetap di tempatnya`);
  }
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  // Delapan program (docs/216): empat program utama terlihat, sisanya dibuka tombol, kartu menumpang di panel kuning
  const hrefs = () => p.locator(".ht-cards a").evaluateAll((e) => e.filter((x) => x.offsetParent).map((x) => x.getAttribute("href")));
  ok((await hrefs()).join() === "/course/jlpt,/course/jft,/course/introduce-to-japanese,/grammar", "empat program utama terlihat lebih dulu");
  const lap = await p.evaluate(() => { const c = document.querySelector(".ht-canvas").getBoundingClientRect(), a = document.querySelector(".ht-cards a").getBoundingClientRect(); return a.top < c.bottom - 40 && a.bottom > c.bottom + 40 && getComputedStyle(document.querySelector(".ht-cards a")).backgroundColor === "rgb(255, 255, 255)"; });
  ok(lap, "kartu putih menumpang di tepi bawah panel kuning");
  ok(one(await at("ht-all").innerText()) === "Lihat semua program" && (await at("ht-all").getAttribute("aria-expanded")) === "false", "tombol Lihat semua program");
  await at("ht-all").click();
  ok((await hrefs()).join() === "/course/jlpt,/course/jft,/course/introduce-to-japanese,/grammar,/vocabulary,/kanji,/practice/reading,/practice/choukai", "tombol membuka empat kelas lain, delapan program tetap terjangkau");
  await at("ht-all").click();
  ok((await hrefs()).length === 4 && one(await at("ht-all").innerText()) === "Lihat semua program", "tombol menutupnya lagi");
  // Animasi kelas dan shinkansen
  const scene = () => at("ht-scene").getAttribute("data-scene");
  const train = () => p.locator(".lp-promo-track").evaluate((e) => e.getBoundingClientRect().left);
  const seen = [];
  for (let i = 1; i <= 5; i++) {
    seen.push(await scene());
    // Semua isi adegan selesai muncul sebelum adegannya berganti
    const late = await p.evaluate(() => {
      const end = (a) => a.effect.getComputedTiming().endTime;
      const all = document.getAnimations(), clock = all.find((a) => a.animationName === "ht-clock");
      return all.filter((a) => a.effect.target.closest(".hc") && end(a) > end(clock) - 1500 && !["hc-first", "hc-typing"].includes(a.animationName)).map((a) => a.animationName);
    });
    ok(!late.length, `adegan ${i} selesai sebelum berganti ${late}`);
    await next(p);
  }
  ok(seen.join() === "1,2,3,4,5" && (await scene()) === "1", "lima adegan berganti sendiri lalu berulang");
  const from = await train();
  await p.waitForTimeout(600);
  ok((await train()) < from, "shinkansen di pita berjalan dari kanan ke kiri");
  ok((await p.locator(".lp-promo ul").first().locator(".lp-nose").count()) === 2 && !(await p.locator(".ht-train, .ht-town, .ht-bridge").count()), "kereta hanya di pita, kota dan jembatan rel sudah tidak ada");
  ok(!(await p.locator(".ht-line, [data-testid^=ht-station]").count()), "kotak biru lima stasiun sudah tidak ada");
  await at("ht-pic").hover();
  await p.locator(".ht-pause").click();
  await p.waitForTimeout(100);
  ok((await p.locator(".ht-pause").getAttribute("aria-label")) === "Putar", "jeda menghentikan animasi");
  ok(!(await p.locator("[data-testid=ht-unmute], [data-testid=ht-full]").count()), "animasi tanpa suara tidak menawarkan tombol suara");
  await at("ht-pic").hover();
  await p.locator(".ht-pause").click();
  // Salam mengikuti jam perangkat, juga saat halamannya dibiarkan terbuka
  const clockCtx = await browser.newContext();
  await clockCtx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const clock = await clockCtx.newPage();
  await clock.clock.install({ time: new Date(2026, 11, 28, 3, 59, 30) });
  await clock.goto(`${B}/`);
  const hello = async (time, words) => {
    await clock.waitForFunction((w) => { const t = document.querySelector(".lp-promo ul")?.innerText ?? ""; return w.every((x) => t.includes(x)); }, words, { timeout: 5000 });
    ok(true, `salam pukul ${time}: ${words.join(", ")}`);
  };
  await hello("03.59", ["こんばんは", "Selamat malam!", "Good evening!"]);
  for (const [h, words] of [[4, ["おはようございます", "Selamat pagi!", "Good morning!"]], [11, ["こんにちは", "Selamat siang!", "Good afternoon!"]], [15, ["こんにちは", "Selamat sore!", "Good afternoon!"]], [18, ["こんばんは", "Selamat malam!", "Good evening!"]]]) {
    await clock.clock.setSystemTime(new Date(2026, 11, 28, h, 0, 5));
    await clock.clock.runFor(61_000);
    await hello(`${h}.00`, words);
  }
  await clock.context().close();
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
const cut = (p) => p.evaluate(() => [...document.querySelectorAll(".ht main :is(h1, h2, h3, p, b, button, a, dt, dd, li, span)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest("[aria-hidden=true], .hc, .ht-train") && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 30)}`));
const TITLES = { id: "Kelas bahasa Jepang yang datang ke kamu.", en: "The Japanese class that comes to you.", ja: "あなたのもとへ来る、日本語の教室。" };
const size = async (w, l) => {
  const p = await open(w, w < 800 ? 844 : 900, l, 2);
  await p.waitForFunction((t) => document.querySelector("h1").innerText.replace(/[\s\u2060]+/g, "") === t.replace(/\s+/g, ""), TITLES[l], { timeout: 5000 });
  const bad = await cut(p);
  // Isi layar kelas dan gambar kartu tidak keluar dari kotaknya
  for (let i = 1; i <= 5; i++) {
    if (i > 1) await next(p);
    bad.push(...(await p.evaluate(() => {
      document.getAnimations().filter((a) => a.effect.target.closest(".hc") && a.effect.getTiming().iterations === 1).forEach((a) => a.finish());
      const box = document.querySelector(".hc").getBoundingClientRect();
      const out = [...document.querySelectorAll(".hc-in p, .hc-in span, .hc-in b, .hc-in li, .hc-book > div")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > box.right + 1 || r.bottom > box.bottom + 1; });
      const chat = document.querySelector(".hc-chat"), book = [...document.querySelectorAll(".hc-book > div")];
      return [...out, ...(chat && chat.scrollHeight > chat.clientHeight + 1 ? [chat] : []), ...book.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)].map((e) => `adegan ${e.className || e.tagName} ${e.innerText.slice(0, 20)}`);
    })));
  }
  await p.getByTestId("ht-all").click();
  bad.push(...(await p.locator(".hp").evaluateAll((e) => e.filter((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1).map((x) => x.className))));
  ok((await wide(p)) === 0 && !bad.length, `${l} ${w}: tanpa geser samping dan tulisan terpotong ${bad}`);
  await shoot(p, `home-${l}-${w}`);
  await p.context().close();
};
const sizes = async (l) => { for (const w of (process.env.WIDTHS ?? "320,360,390,768,1024,1280").split(",").map(Number)) await size(w, l); };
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
/** Video dari Kelola Video di layar laptop: kontrol seperti YouTube (docs/170). Daftar videonya ditiru, videonya milik MANABI. */
const video = async (mobile) => {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const p = await ctx.newPage(), at = (id) => p.getByTestId(id), name = mobile ? "ponsel" : "komputer";
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.route("**/api/v1/site/videos", (r) => r.fulfill({ json: [{ id: "uji", slot: "home-classroom", url: "/exam/promo/ruang-id.mp4", poster: "", width: 1280, height: 720, duration: 40 }] }));
  await p.goto(`${B}/`);
  const v = (f) => at("ht-video").evaluate(f);
  await p.waitForFunction(() => { const e = document.querySelector("[data-testid=ht-video]"); return e?.currentTime > 0.5 && e.muted && e.loop; });
  const row = () => p.locator(".ht-row").evaluate((e) => e.clientHeight);
  ok((await row()) === 0, `${name}: video berjalan tanpa suara, kontrolnya tersembunyi`);
  ok((await at("ht-unmute").evaluate((e) => getComputedStyle(e).color)) === "rgb(16, 19, 28)", `${name}: tulisan tombol suara terbaca`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-video-${name}.png` });
  await (mobile ? at("ht-unmute").tap() : at("ht-unmute").click());
  await p.waitForFunction(() => { const e = document.querySelector("[data-testid=ht-video]"); return !e.muted && !e.loop && !e.paused && e.currentTime < 3; });
  ok(!(await at("ht-unmute").count()), `${name}: suara menyala dari awal video`);
  await p.waitForFunction(() => !document.querySelector(".ht-pic").matches(".is-awake"), null, { timeout: 8000 });
  await (mobile ? at("ht-pic").tap({ position: { x: 80, y: 60 } }) : at("ht-pic").hover());
  ok((await row()) > 30, `${name}: kontrol muncul`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-kontrol-${name}.png` });
  await at("ht-seek").fill("12");
  ok((await v((e) => e.currentTime)) >= 12, `${name}: garis waktu bisa digeser`);
  if (!mobile) {
    await at("ht-full").click();
    await p.waitForFunction(() => document.fullscreenElement?.matches(".ht-pic") && document.querySelector(".ht-pic").getBoundingClientRect().width === innerWidth);
    ok(true, "layar penuh memenuhi layar, tidak miring");
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-penuh.png` });
    await at("ht-full").click();
    await p.waitForFunction(() => !document.fullscreenElement);
  } else ok((await wide(p)) === 0, "ponsel: tanpa geser samping");
  await v((e) => { e.currentTime = e.duration - 0.2; });
  await p.waitForFunction(() => { const e = document.querySelector("[data-testid=ht-video]"); return e.muted && e.loop && !e.paused && e.currentTime < 3; });
  ok((await at("ht-unmute").count()) === 1, `${name}: selesai ditonton, kembali berulang tanpa suara`);
  await ctx.close();
};
await Promise.all([video(false), video(true)]);
await Promise.all([desktop(), ...Object.keys(TITLES).map(sizes), ...(process.env.NO_LOGIN ? [] : [user()])]);
ok(!errors.length, `tidak ada galat halaman ${errors}`);
await browser.close();
