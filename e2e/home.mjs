// E2E beranda promosi "/" (docs/242): layar pertama dan videonya, coba tiga hal, kereta program, paket, delapan program, panel Persiapan, tiga bahasa, komputer dan ponsel.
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
  // Tombolnya baru hidup sesudah React terpasang
  await page.waitForFunction(() => Object.keys(document.querySelector("[data-testid=pm-train-pause]") ?? {}).some((k) => k.startsWith("__react")));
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
    const path = e.querySelectorAll("path:not(.is-guide)")[n], m = path.getScreenCTM(), l = path.getTotalLength();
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
  ok(one(await p.locator("h1").innerText()) === TITLES.id, "judul layar pertama");
  await shoot(p, "home-1440");
  ok((await wide(p)) === 0, "komputer: tidak ada geser samping");
  const dead = await p.evaluate(() => [...document.querySelectorAll('.lp a[href^="#"], .lp a[href^="/#"]')].map((a) => a.hash).filter((h) => !document.querySelector(h)));
  ok(!dead.length, `semua tautan di dalam halaman punya tujuan ${dead}`);
  for (const id of ["program", "jam1", "jam5", "sensei", "filosofi", "paket"]) ok((await p.locator(`#${id}`).count()) === 1, `tanda #${id} ada`);
  const text = await p.locator("main").innerText();
  ok(!/gratis|tanpa biaya|•••|diskon|\d+ siswa/i.test(text), "tanpa kata gratis, harga kosong, atau jumlah siswa");
  ok(/Harga segera diumumkan|Rp/.test(text) && text.includes("bukan ujian resmi"), "harga ditulis jujur, dan simulasinya disebut bukan ujian resmi");
  // Huruf ramping (user 2027-01-01 17:42 WIB)
  const big = await p.evaluate(() => [...document.querySelectorAll(".pm main :is(h2, h3, p, a, button, dd)")].filter((e) => !e.closest("[aria-hidden=true]") && parseFloat(getComputedStyle(e).fontSize) > 24).map((e) => e.className || e.innerText.slice(0, 20)));
  ok(big.every((x) => x.includes("brush")), `huruf tidak ada yang membesar ${big}`);
  // Pita promosi dan panel atas selalu terlihat
  for (const y of [0, 900, 3000]) {
    await p.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y);
    const [promo, header] = await p.evaluate(() => [".lp-promo", ".lp-header"].map((x) => document.querySelector(x).getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.bottom)]));
    ok(promo[0] === 0 && header[0] === promo[1], `digulung ${y}: pita dan panel atas tetap di tempatnya`);
  }
  // Tamu: paket, kelas contoh, pendaftaran
  ok((await at("lp-hero-start").getAttribute("href")) === "#paket" && (await at("lp-cta").getAttribute("href")) === "#paket" && (await at("ht-see-classroom").getAttribute("href")) === "/smart-classroom", "tombol tamu menuju paket dan kelas contoh");
  ok((await at("pm-pack-1").getByRole("link").getAttribute("href")) === "/register", "paket bundling menuju pendaftaran");
  const hrefs = await p.locator("[data-testid^=ht-class-]").evaluateAll((e) => e.map((x) => x.getAttribute("href")).sort());
  ok(hrefs.join() === "/course/introduce-to-japanese,/course/jft,/course/jlpt,/grammar,/kanji,/practice/choukai,/practice/reading,/vocabulary", "delapan program terjangkau");
  // Kotak menulis
  await p.evaluate(() => (location.hash = "#jam1"));
  await p.waitForFunction(() => { const y = document.querySelector("#jam1").getBoundingClientRect().top, h = document.querySelector(".lp-header").getBoundingClientRect().bottom; return y > h - 12 && y < h + 90; });
  ok(true, "tautan #jam1 berhenti di bawah panel atas");
  await at("ht-pad").scrollIntoViewIfNeeded();
  await stroke(p, 0, true);
  ok((await at("ht-say").innerText()).startsWith("Belum pas"), "goresan terbalik ditolak");
  for (let k = 0; k < 3; k++) await stroke(p, k);
  ok((await p.locator("[data-testid=ht-pad] .is-done").count()) === 3, "あ selesai ditulis, 3 goresan");
  await at("ht-redo").click();
  ok(!(await p.locator("[data-testid=ht-pad] .is-done").count()), "tulisannya bisa dihapus");
  await p.locator(".pm-options button").nth(0).click();
  ok((await at("ht-why").innerText()).startsWith("Belum tepat") && (await p.locator(".pm-options .is-right").innerText()).includes("おくれて"), "jawaban salah menampilkan jawaban benar dan alasannya");
  await p.locator(".pm-options button").nth(1).click();
  ok((await at("ht-why").innerText()).startsWith("Benar"), "jawaban benar");
  const said = await at("ht-answer").innerText();
  await p.locator(".pm-asks button").nth(1).click();
  ok((await at("ht-answer").innerText()) !== said, "pertanyaan lain, jawaban lain");
  // Kereta program
  const left = (k) => at(`pm-train-${k}`).evaluate((e) => Math.round(e.getBoundingClientRect().left));
  await at("pm-promo").scrollIntoViewIfNeeded();
  await at("pm-stop-1").click();
  const far = await left(1);
  await p.waitForTimeout(1200);
  const near = await left(1);
  ok(near < far && far > 100, `kereta datang dari kanan (${far} ke ${near})`);
  await at("pm-train-pause").click();
  const names = ["Persiapan & Simulasi Ujian JFT", "Persiapan & Simulasi Ujian JLPT", "Introduce to Japanese", "Grammar Master Class", "Paket Bundling"];
  for (const [k, name] of names.entries()) {
    await at(`pm-stop-${k}`).click();
    const shown = await p.evaluate(() => { const box = document.querySelector(".pm-station").getBoundingClientRect(); return [...document.querySelectorAll(".pm-offer h3")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e.closest(".pm-train")).visibility !== "hidden" && r.left >= box.left && r.right <= box.right; }).map((e) => e.innerText); });
    ok(shown.join() === name, `perhentian ${k + 1}: hanya ${name} ${shown}`);
  }
  const still = await left(4);
  await p.waitForTimeout(500);
  ok((await left(4)) === still, "jeda menghentikan kereta");
  // Panel Persiapan
  await at("pm-prep").scrollIntoViewIfNeeded();
  await at("pm-prep-pause").click();
  const seen = (sel) => p.evaluate((s) => { const e = document.querySelector(s); let o = 1; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); o = c.visibility === "hidden" || c.display === "none" ? 0 : o * c.opacity; } return o > 0.5; }, sel);
  for (const [i, steps] of [[0, 5], [1, 5]]) {
    await at(`pm-tab-${i}`).click();
    ok((await seen(`[data-testid=${["pm-listen", "pm-read"][i]}]`)) && !(await seen(`[data-testid=${["pm-read", "pm-listen"][i]}]`)), `${["聴解", "読解"][i]} N3 tampil sendiri`);
    for (let k = 0; k < steps; k++) {
      await at(`pm-step-${i}-${k}`).click();
      ok((await at(`pm-step-${i}-${k}`).getAttribute("class"))?.includes("is-on"), `langkah ${i + 1}.${k + 1}`);
      if (SHOTS) await at("pm-prep").screenshot({ path: `${SHOTS}/prep-${i}-${k}.png` });
    }
  }
  await at("pm-sound").click();
  await p.waitForFunction(() => { const a = document.querySelector("[data-testid=pm-audio]"); return !a.paused && a.currentTime > 0.3; });
  ok(true, "suara soal mendengar menyala lewat tombolnya");
  await at("pm-sound").click();
  ok(await at("pm-audio").evaluate((a) => a.paused), "suara bisa dimatikan");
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
  const calm = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await calm.goto(`${B}/`);
  await calm.getByTestId("landing-page").waitFor();
  await calm.getByTestId("pm-promo").scrollIntoViewIfNeeded();
  const spot = () => calm.getByTestId("pm-train-0").evaluate((e) => e.getBoundingClientRect().left);
  const was = await spot();
  await calm.waitForTimeout(500);
  ok((await spot()) === was && !(await calm.evaluate(() => document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity).length)), "setelan kurangi gerakan: semua diam");
  await calm.close();
  await p.goto(`${B}/sources`);
  await p.getByTestId("sources").waitFor();
  const sources = await p.getByTestId("sources").innerText();
  ok(["KanjiVG", "Supertonic 3"].every((x) => sources.includes(x)) && !sources.includes("Mount Fuji"), "halaman Sumber & Lisensi terbuka untuk tamu");
  ok(p.url().endsWith("/sources"), "tamu tidak dialihkan ke login");
  await shoot(p, "sources");
};
/** Teks yang keluar dari layar atau terpotong kotaknya sendiri. */
const cut = (p) => p.evaluate(() => [...document.querySelectorAll(".pm main :is(h1, h2, h3, p, b, button, a, dt, dd, li, span)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest("[aria-hidden=true], .pm-station") && getComputedStyle(e).visibility !== "hidden" && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 30)}`));
const TITLES = { id: "Kelas bahasa Jepang yang datang ke kamu.", en: "The Japanese class that comes to you.", ja: "あなたのもとへ来る、日本語の教室。" };
const size = async (w, l) => {
  const p = await open(w, w < 800 ? 844 : 900, l, 2);
  await p.waitForFunction((t) => document.querySelector("h1").innerText.replace(/[\s\u2060]+/g, "") === t.replace(/\s+/g, ""), TITLES[l], { timeout: 5000 });
  const bad = await cut(p);
  // Isi setiap kereta muat di panelnya, dan tawarannya tidak tertutup jendelanya
  await p.getByTestId("pm-train-pause").click();
  for (let k = 0; k < 5; k++) {
    await p.getByTestId(`pm-stop-${k}`).click();
    bad.push(...(await p.evaluate((k) => {
      const box = document.querySelector(".pm-station").getBoundingClientRect(), t = document.querySelector(`[data-testid=pm-train-${k}]`), o = t.querySelector(".pm-offer").getBoundingClientRect();
      const out = [...t.querySelectorAll(".pm-offer *")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < box.left || r.right > box.right + 1 || r.bottom > box.bottom; });
      const over = [...t.querySelectorAll(".pm-body > :not(.pm-offer)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.left < o.right - 1 && r.right > o.left + 1 && r.top < o.bottom - 1 && r.bottom > o.top + 1; });
      return [...out, ...over].map((e) => `kereta ${k} ${e.className || e.tagName}`);
    }, k)));
    if (SHOTS && l === "id") await p.locator(".pm-station").screenshot({ path: `${SHOTS}/kereta-${w}-${k}.png` });
  }
  ok((await wide(p)) === 0 && !bad.length, `${l} ${w}: tanpa geser samping dan tulisan terpotong ${[...new Set(bad)]}`);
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
/** Video dari Kelola Video di layar pertama: kontrol seperti YouTube. Daftar videonya ditiru, videonya milik MANABI. */
const video = async (mobile) => {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const p = await ctx.newPage(), at = (id) => p.getByTestId(id), name = mobile ? "ponsel" : "komputer";
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.route("**/api/v1/site/videos", (r) => r.fulfill({ json: [{ id: "uji", slot: "home-promo", url: "/classroom/guide.mp4", poster: "", width: 1280, height: 720, duration: 40 }] }));
  await p.goto(`${B}/`);
  const v = (f) => at("ht-video").evaluate(f);
  await p.waitForFunction(() => { const e = document.querySelector("[data-testid=ht-video]"); return e?.currentTime > 0.5 && e.muted && e.loop; });
  const row = () => p.getByTestId("ht-row").evaluate((e) => e.clientHeight);
  ok((await row()) === 0, `${name}: video berjalan tanpa suara, kontrolnya tersembunyi`);
  ok(await at("ht-unmute").isVisible(), `${name}: tombol suara terlihat`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-video-${name}.png` });
  await (mobile ? at("ht-unmute").tap() : at("ht-unmute").click());
  await p.waitForFunction(() => { const e = document.querySelector("[data-testid=ht-video]"); return !e.muted && !e.loop && !e.paused && e.currentTime < 3; });
  ok(!(await at("ht-unmute").count()), `${name}: suara menyala dari awal video`);
  await p.waitForFunction(() => !document.querySelector(".pm-pic").matches(".is-awake"), null, { timeout: 8000 });
  await (mobile ? at("ht-pic").tap({ position: { x: 80, y: 60 } }) : at("ht-pic").hover());
  ok((await row()) > 30, `${name}: kontrol muncul`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-kontrol-${name}.png` });
  await at("ht-seek").fill("12");
  ok((await v((e) => e.currentTime)) >= 12, `${name}: garis waktu bisa digeser`);
  if (!mobile) {
    await at("ht-full").click();
    await p.waitForFunction(() => document.fullscreenElement?.matches(".pm-pic") && document.querySelector(".pm-pic").getBoundingClientRect().width === innerWidth);
    ok(true, "layar penuh memenuhi layar");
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
