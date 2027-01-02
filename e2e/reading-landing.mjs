// E2E halaman utama Reading Master Class (docs/253): terbuka tanpa login, lima kertas yang barisnya bisa ditekan, lima langkah dengan satu cerita,
// lembar koran dari berita asli, contoh soal N5 sampai N1 dan JFT, tautan ke ruang kelas, tiga bahasa, 320 sampai 1440 px.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const PAGE = "/practice/reading", ROOM = "/practice/reading/class";
const TITLES = { id: "Reading Master Class", en: "Reading Master Class", ja: "読解マスタークラス" };
const SRC = new URL("../frontend/src/", import.meta.url);
const LESSONS = readFileSync(new URL("components/reading/reading-lessons.ts", SRC), "utf8").replace(/[[\]{}*]/g, "");
const DIR = new URL("content/dokkai-news/", SRC);
const NEWS = Object.fromEntries(readdirSync(DIR).map((f) => JSON.parse(readFileSync(new URL(encodeURIComponent(f), DIR), "utf8"))).map((n) => [String(n.source.revision), n.paragraphs.join("")]));
const one = (s) => s.replace(/\s+/g, " ").trim();
/** Tulisan tanpa cara baca. */
const bare = (loc) => loc.evaluate((e) => { const c = e.cloneNode(true); c.querySelectorAll("rt").forEach((x) => x.remove()); return c.textContent.trim(); });
const browser = await chromium.launch();
const errors = [];
const open = async (width, locale = "id", path = PAGE) => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 } });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${B}${path}`);
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const ANSWERS = { 5: 2, 4: 3, 3: 1, 2: 4, 1: 2 };

const papers = async (width) => {
  const p = await open(width), at = (id) => p.getByTestId(id);
  ok(one(await p.locator("h1").innerText()) === TITLES.id, `${width}: halaman terbuka tanpa login`);
  if (width > 1000) { const b = await at("rc-paper").boundingBox(); ok(b.width <= 512 && b.height <= 300, `kertasnya ramping (${Math.round(b.width)} x ${Math.round(b.height)})`); }
  for (const [lv, hit] of Object.entries(ANSWERS)) {
    await at(`rc-pick-${lv}`).click();
    const lines = p.locator("[data-testid^=rc-line-]");
    for (let i = 0; i < (await lines.count()); i++) { const t = await bare(lines.nth(i)); ok(LESSONS.includes(t), `N${lv} baris ${i + 1} sama dengan bacaan kelasnya`); }
    const desk = await p.locator(".rc-desk").evaluate((d) => [...d.querySelectorAll("*")].filter((e) => { const r = e.getBoundingClientRect(), b = d.getBoundingClientRect(); return r.width && (r.bottom > b.bottom + 1 || r.top < b.top - 1 || r.right > b.right + 1 || r.left < b.left - 1); }).map((e) => e.className || e.tagName));
    ok(!desk.length, `N${lv}: isinya utuh di mejanya ${desk}`);
    await at("rc-line-0").click();
    ok((await at("rc-caption").innerText()).includes("Bukan baris ini") && !(await p.locator(".rc-ln.is-hit").count()), `N${lv}: baris yang salah ditulis salah, artinya tampil`);
    await at(`rc-line-${hit}`).click();
    ok((await at("rc-caption").innerText()).includes("Benar.") && (await p.locator(".rc-ln.is-hit").count()) === 1, `N${lv}: baris yang benar dilingkari`);
    if (SHOTS) await at("rc-paper").screenshot({ path: `${SHOTS}/kertas-${lv}-${width}.png` });
  }
  await p.context().close();
};

const steps = async (width, locale) => {
  const p = await open(width, locale), at = (id) => p.getByTestId(id), m = `${locale} ${width}`;
  const text = await p.locator("[data-testid=rc-story] p > span").evaluateAll((x) => x.map((e) => { const c = e.cloneNode(true); c.querySelectorAll("rt").forEach((r) => r.remove()); return c.textContent; }));
  ok(text.length === 4 && text.every((t) => LESSONS.includes(t)), `${m}: ceritanya sama dengan kelasnya`);
  const right = at("rc-panel").locator("[data-right]");
  await at("rc-panel").locator("button:not([data-right]):not(.pm-dark)").first().click();
  ok((await p.locator(".rc-ans .is-wrong").count()) === 1 && one(await at("rc-result").innerText()).length > 5, `${m}: jawaban salah diberi tahu`);
  await right.click();
  ok((await p.locator(".rc-ans .is-right").count()) === 1, `${m}: 読む terjawab`);
  await at("rc-next").click();
  for (let i = 0; i < 4; i++) {
    ok((await p.locator("[data-testid=rc-story] [data-lit]").count()) === 1, `${m}: kata ${i + 1} disorot di cerita`);
    await right.click();
    if (i < 3) await at("rc-next-word").click();
  }
  await at("rc-next").click();
  ok((await at("rc-arrow").count()) === 0, `${m}: panahnya baru muncul setelah dijawab`);
  await right.click();
  await p.waitForFunction(() => document.querySelector("[data-testid=rc-arrow] path")?.getAttribute("d"));
  const near = () => p.evaluate(() => { const a = document.querySelector("[data-testid=rc-arrow] path").getBoundingClientRect(), f = document.querySelector('[data-mark="sore"]').getBoundingClientRect(), t = document.querySelector('[data-mark="umbrella"]').getBoundingClientRect(); return Math.abs(a.bottom - f.top) < 6 && Math.abs(a.top - t.bottom) < 8; });
  ok(await near(), `${m}: panah それ tepat sampai ke かさ`);
  if (locale !== "ja") { await at("rc-meaning").click(); ok((await p.locator("[data-testid=rc-story] small").count()) === 4, `${m}: arti tiap kalimat terbuka`); await p.waitForTimeout(200); ok(await near(), `${m}: panahnya ikut menyesuaikan`); }
  await at("rc-kana").click();
  ok(!(await p.locator("[data-testid=rc-story] rt").first().isVisible()), `${m}: furigana bisa disembunyikan`);
  await p.waitForTimeout(200);
  if (SHOTS) await at("rc-steps").screenshot({ path: `${SHOTS}/langkah-${locale}-${width}.png` });
  await at("rc-next").click();
  for (const i of [1, 0, 1, 2, 3]) await p.locator(`[data-testid=rc-panel] [data-order="${i}"]`).click();
  ok((await p.locator(".rc-ans .is-right").count()) === 4, `${m}: empat kejadian tersusun`);
  await at("rc-next").click();
  await right.click();
  ok((await at("rc-more").getAttribute("href")) === `${ROOM}?level=4`, `${m}: langkah terakhir menuju kelasnya`);
  // Tamu di peramban tanpa suara: ditulis jujur atau berhenti, tidak macet
  await at("rc-listen").click();
  await p.waitForFunction(() => document.querySelector("[data-testid=rc-listen]").getAttribute("aria-pressed") === "false", null, { timeout: 45000 }).catch(() => at("rc-listen").click());
  ok((await at("rc-listen").getAttribute("aria-pressed")) === "false", `${m}: Dengar bisa dihentikan`);
  await p.context().close();
};

const rest = async () => {
  const p = await open(1440), at = (id) => p.getByTestId(id);
  const arts = at("rc-news");
  ok((await arts.count()) === 5, "lima berita di satu lembar");
  for (let i = 0; i < 5; i++) {
    const id = (await arts.nth(i).getAttribute("href")).split("article=")[1];
    const t = await arts.nth(i).locator("p").innerText();
    ok(NEWS[id].startsWith(t.replace(/\n/g, "")), `berita ${id}: teksnya tidak diubah`);
  }
  const cut = await p.evaluate(() => [...document.querySelectorAll(".rc-art")].filter((a) => { const h = a.querySelector("h3"), b = a.firstElementChild, q = a.querySelector("p"); return h.scrollHeight > b.clientHeight + 1 || Math.abs((q.clientWidth / parseFloat(getComputedStyle(q).lineHeight)) % 1 - 0.5) < 0.4; }).length);
  ok(!cut, "judul utuh dan tidak ada baris koran yang terbelah");
  for (const [id, n] of [["5", 1], ["4", 2], ["3", 2], ["2", 3], ["1", 0], ["jft", 2]]) {
    await at(`rc-exam-${id}`).click();
    ok(!(await p.locator(".rc-exam .is-right").count()), `soal ${id}: kuncinya tidak terlihat sebelum dijawab`);
    await at(`rc-answer-${n ? 0 : 1}`).click();
    ok((await p.locator(".rc-exam .is-right").getAttribute("data-testid")) === `rc-answer-${n}` && one(await at("rc-why").innerText()).length > 30, `soal ${id}: alasannya tampil`);
  }
  const text = await p.locator(".rc").innerText();
  ok(!/gratis|tanpa biaya|diskon|\d+ siswa|—|;|kurikulum|sertifikat/i.test(text) && /Harga segera diumumkan|Rp/.test(await at("rc-ticket").innerText()), "harga ditulis jujur, tanpa buku dan angka karangan");
  ok(!/橋|jembatan/i.test(text), "tanpa bagian jembatan");
  ok((await at("rc-take").getAttribute("href")) === "/register" && (await p.locator('.rc a[href="/promo"]').count()) === 2, "tombol ambil kelas dan semua paket");
  ok((await p.locator('.rc a[href^="/sources"]').count()) === 2 && (await at("rc-rack").getAttribute("href")) === "/practice/reading/library", "sumber dan rak koran tertaut");
  const { items } = { items: await p.locator("[data-testid=rc-ticket] li").first().innerText() };
  ok(items.includes(String((LESSONS.match(/^ {6}title: /gm) ?? []).length)), `jumlah bacaan sesuai kelasnya (${items})`);
  await at("rc-enter").click();
  await p.waitForURL((u) => u.pathname === ROOM);
  await p.locator("[data-testid=class-back]:visible").first().click();
  await p.waitForURL(`${B}${PAGE}`);
  ok(true, "Mulai membaca membuka ruangnya, dan Kembali pulang ke halaman ini");
  await p.context().close();
  const q = await open(1440, "id", `${PAGE}?level=3`);
  await q.waitForURL((u) => u.pathname === ROOM && u.searchParams.get("level") === "3");
  ok(true, "tautan ke level tertentu tetap langsung ke kelasnya");
  await q.context().close();
};

const size = async (w, l) => {
  const p = await open(w, l);
  await p.waitForFunction((t) => document.querySelector("h1")?.innerText.replace(/\s+/g, "") === t.replace(/\s+/g, ""), TITLES[l]);
  if (SHOTS) { await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); }); await p.screenshot({ path: `${SHOTS}/${l}-${w}.png`, fullPage: true }); }
  const check = () => p.evaluate(() => [...document.querySelectorAll(".rc :is(h1, h2, h3, p, b, button, a, li, span, small)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest(".sr-only, .rc-art > div, .is-news") && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 24)}`));
  const bad = [];
  for (const i of [1, 2, 3, 4, 0]) { await p.getByTestId(`rc-step-${i}`).click(); bad.push(...(await check())); }
  for (const lv of [1, 2, 3, 4, 5]) { await p.getByTestId(`rc-pick-${lv}`).click(); bad.push(...(await check())); }
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const tiny = w > 700 ? [] : await p.evaluate(() => [...document.querySelectorAll(".rc button:not(.mcl-back)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && Math.min(r.width, r.height) < 38; }).map((e) => e.dataset.testid));
  ok(!wide && !bad.length && !tiny.length, `${l} ${w}: tanpa geser samping, tulisan terpotong, dan tombol terlalu kecil ${[...new Set([...bad, ...tiny])]}`);
  await p.context().close();
};
const sizes = Object.keys(TITLES).map(async (l) => { for (const w of [320, 360, 390, 768, 1024, 1280, 1440]) await size(w, l); });
const done = await Promise.allSettled([papers(1440), papers(360), steps(1440, "id"), steps(390, "en"), steps(1024, "ja"), rest(), ...sizes]);
await browser.close();
for (const r of done) if (r.status === "rejected") console.log("✗", String(r.reason).slice(0, 700));
ok(done.every((r) => r.status === "fulfilled"), "semua bagian lolos");
ok(!errors.length, `tidak ada galat halaman ${errors}`);
