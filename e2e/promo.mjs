// E2E halaman /promo (docs/243): dibuka dari "Lihat semua" di beranda, pilihan tampilan, tabel isi paket, delapan program, tombol Kembali, tiga bahasa, 320 sampai 1440 px.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const errors = [];
const open = async (width, locale, path = "/promo") => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 } });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${B}${path}`);
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const TITLES = { id: "Promo dan paket program MANABI", en: "Offers and packages from MANABI", ja: "MANABIの プログラムとパック" };
const one = (s) => s.replace(/\s+/g, " ").trim();

const flow = async () => {
  const p = await open(1440, "id", "/"), at = (id) => p.getByTestId(id);
  await at("pm-see-all").click();
  await at("offers-page").waitFor();
  ok(new URL(p.url()).pathname === "/promo" && one(await at("offers-page").locator("h1").innerText()) === TITLES.id, "Lihat semua di beranda membuka /promo tanpa login");
  const text = await at("offers-page").locator("main").innerText();
  ok(!/gratis|tanpa biaya|•••|diskon|\d+ siswa/i.test(text) && /Harga segera diumumkan|Rp/.test(text), "harga ditulis jujur, tanpa potongan karangan");
  const hrefs = await p.locator("[data-testid^=po-class-] a, [data-testid^=po-exam-] a").evaluateAll((e) => e.map((x) => x.getAttribute("href")).sort());
  ok(hrefs.join() === "/course/introduce-to-japanese,/course/jft,/course/jlpt,/grammar,/kanji,/practice/choukai,/practice/reading,/vocabulary", "delapan program punya tombolnya");
  ok((await at("po-bundle").getAttribute("href")) === "/register", "paket bundling menuju pendaftaran");
  const row = (i) => p.locator(".po-table tbody tr").nth(i).locator("td").allInnerTexts().then((x) => x.map(one).join("|"));
  ok((await p.locator(".po-table tbody tr").count()) === 7 && (await row(0)) === "Satu kelas|Semua kelas|Tidak termasuk" && (await row(1)) === "Tidak termasuk|Termasuk|Termasuk", "tabel isi paket terbaca juga oleh pembaca layar");
  const shown = () => p.evaluate(() => ["tiga-paket", "ujian", "kelas"].filter((x) => document.getElementById(x)).join());
  for (const [x, want] of [["packages", "tiga-paket"], ["exams", "ujian"], ["classes", "kelas"], ["all", "tiga-paket,ujian,kelas"]]) {
    await at(`po-show-${x}`).click();
    ok((await shown()) === want && (await at(`po-show-${x}`).getAttribute("aria-pressed")) === "true", `pilihan ${x}: ${want}`);
  }
  // Dari pilihan Paket, tombol kartunya tetap menemukan bagian yang dituju
  await at("po-show-packages").click();
  await at("offers-page").getByTestId("pm-pack-0").getByRole("link").click();
  await p.waitForFunction(() => { const e = document.getElementById("kelas"); if (!e) return false; const y = e.getBoundingClientRect().top; return y > 60 && y < 260; });
  ok(true, "Pilih kelasnya membuka bagian Kelas");
  await at("class-back").click();
  await at("landing-page").waitFor();
  ok(new URL(p.url()).pathname === "/", "tombol Kembali pulang ke beranda");
};
const size = async (w, l) => {
  const p = await open(w, l);
  await p.waitForFunction((t) => document.querySelector("h1")?.innerText.replace(/\s+/g, "") === t.replace(/\s+/g, ""), TITLES[l]);
  const bad = await p.evaluate(() => [...document.querySelectorAll(".pm main :is(h1, h2, h3, p, b, button, a, th, td, li, span, small)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest(".sr-only") && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 24)}`));
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/promo-${l}-${w}.png`, fullPage: true });
  ok(!wide && !bad.length, `${l} ${w}: tanpa geser samping dan tulisan terpotong ${[...new Set(bad)]}`);
  await p.context().close();
};
await Promise.all([flow(), ...Object.keys(TITLES).map(async (l) => { for (const w of [320, 360, 390, 768, 1024, 1280, 1440]) await size(w, l); })]);
ok(!errors.length, `tidak ada galat halaman ${errors}`);
await browser.close();
