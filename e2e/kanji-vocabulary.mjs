// E2E halaman Kanji & Vocabulary Master Class (docs/244): terbuka tanpa login, goresan kanji hidup dan bisa dijeda, lima level, kecepatan belajar,
// lima jenis soal, alamat lama /kanji dan /vocabulary, tombol ke kedua jalur, tiga bahasa, komputer dan ponsel. Angka dan isi pertama dicocokkan ke server.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const PAGE = "/kanji-vocabulary";
const TITLES = { id: "Kanji & Vocabulary Master Class", en: "Kanji & Vocabulary Master Class", ja: "漢字・語彙 マスタークラス" };
const one = (s) => s.replace(/\s+/g, " ").trim();
const browser = await chromium.launch();
const errors = [];
const open = async (width, locale = "id", path = PAGE, more = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, ...more });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${B}${path}`);
  await page.evaluate(() => document.fonts.ready);
  return page;
};
/** Keadaan goresan di satu kotak: berapa yang sudah tampak dan seberapa jauh goresannya. */
const ink = (p, id) => p.getByTestId(id).evaluate((e) => [...e.querySelectorAll(".is-ink")].map((x) => Number(getComputedStyle(x).strokeDashoffset.replace("px", ""))).reduce((t, x) => t + (1 - x), 0));

const strokes = async () => {
  const p = await open(1440), at = (id) => p.getByTestId(id);
  ok(one(await p.locator("h1").innerText()) === TITLES.id, "halaman terbuka tanpa login");
  const book = await at("kv-book").boundingBox();
  ok(book.y + book.height < 900 && book.height <= 360 && book.width <= 640, `bukunya ramping dan utuh di layar pertama (${book.width} x ${book.height})`);
  const a = await ink(p, "kv-book");
  await p.waitForTimeout(900);
  const b = await ink(p, "kv-book");
  ok(b > a && b < 13, `goresan di buku ditulis satu per satu (${a.toFixed(1)} lalu ${b.toFixed(1)} dari 13)`);
  await at("kv-book-pause").click();
  const c = await ink(p, "kv-book");
  await p.waitForTimeout(700);
  ok((await ink(p, "kv-book")) === c, "Jeda menghentikan goresannya");
  await at("kv-book-pause").click();
  for (const [i, n] of [[1, 7], [4, 6]]) {
    await at(`kv-pick-${i}`).click();
    await p.waitForFunction((k) => document.querySelectorAll("[data-testid=kv-book] .is-ink").length === k, n);
    ok(true, `kanji ke-${i + 1} di buku punya ${n} goresan`);
  }
  await at("kv-pick-4").evaluate((e) => e.blur());
  await p.waitForFunction(() => document.querySelector("[data-testid=kv-book]").dataset.kanji === "電", null, { timeout: 20000 });
  ok(true, "sesudah selesai, buku membuka kanji berikutnya sendiri");
  await at("kv-writing").scrollIntoViewIfNeeded();
  const d = await ink(p, "kv-writing");
  await p.waitForTimeout(900);
  ok((await ink(p, "kv-writing")) !== d, "goresan 約 di kotak 書く juga hidup");
  await at("kv-writing-pause").click();
  const e = await ink(p, "kv-writing");
  await p.waitForTimeout(700);
  ok((await ink(p, "kv-writing")) === e, "goresan 約 bisa dijeda");
  await p.context().close();
  const still = await open(1440, "id", PAGE, { reducedMotion: "reduce" });
  await still.waitForTimeout(500);
  ok((await ink(still, "kv-book")) > 12.9, "gerakan dikurangi di perangkat: kanjinya langsung utuh");
  await still.context().close();
};

const parts = async () => {
  const p = await open(1440), at = (id) => p.getByTestId(id);
  const api = async (x) => { const r = await p.request.get(`${B}/api/v1/${x}`); if (!r.ok()) throw new Error(`${x} ${r.status()}`); return r.json(); };
  const { modules } = await api("kanji-library/modules");
  const full = await Promise.all(modules.map((m) => api(`kanji-library/modules/${m.number}`)));
  for (const n of [5, 4, 3, 2, 1]) {
    await at(`kv-level-${n}`).click();
    const first = await at("kv-first-kanji").locator("b").allInnerTexts();
    ok(first.length === 10 && (await at("kv-first-words").locator("li").count()) === 10, `N${n}: sepuluh kanji dan sepuluh kata pertama`);
    const own = full.flatMap((m) => m.items).filter((x) => x.level === n).map((x) => x.character);
    ok(own.slice(0, 10).join("") === first.join(""), `N${n}: sama dengan urutan di kelasnya (${first.join("")})`);
    ok(one(await at(`kv-level-${n}`).innerText()).includes(own.length.toLocaleString("id-ID")), `N${n}: jumlah kanjinya ${own.length}`);
    ok((await at("kv-open-kanji").getAttribute("href")) === `/kanji/learn?level=${n}` && (await at("kv-open-words").getAttribute("href")) === `/vocabulary/learn?level=${n}`, `N${n}: kedua tautan kelasnya benar`);
  }
  await at("kv-level-5").click();
  await at("kv-pace-2").click();
  ok(one(await at("kv-days").innerText()).endsWith("40 hari"), "N5 dengan dua pertemuan sehari: 40 hari");
  for (const [i, right] of [[0, 1], [1, 2], [2, 1], [3, 0], [4, 3]]) {
    await at(`kv-kind-${i}`).click();
    const before = one(await at("kv-why").innerText());
    await at(`kv-option-${i % 2 ? right : (right + 1) % 4}`).click();
    ok((await at(`kv-option-${right}`).getAttribute("class"))?.includes("is-right") && one(await at("kv-why").innerText()) !== before, `soal ke-${i + 1}: jawaban benar dan alasannya terbuka`);
  }
  const text = await p.locator(".kv").innerText();
  ok(!/gratis|tanpa biaya|diskon|\d+ siswa|—|;/i.test(text) && /Harga segera diumumkan|Rp/.test(await at("kv-ticket").innerText()), "harga ditulis jujur, tanpa potongan atau angka siswa karangan");
  ok((await at("kv-take").getAttribute("href")) === "/register", "tombol ambil kelas menuju pendaftaran");
  ok((await p.locator('.kv a[href="/kanji/flashcard"]').count()) === 1 && (await p.locator('.kv a[href="/vocabulary/flashcard"]').count()) === 1, "kedua flashcard terjangkau");
  await p.context().close();
};

const doors = async () => {
  for (const old of ["/kanji", "/vocabulary"]) {
    const p = await open(1440, "id", "/");
    await p.goto(`${B}${old}`);
    await p.waitForURL(`${B}${PAGE}`);
    await p.getByTestId("kv-book").waitFor();
    await p.getByTestId("class-back").click();
    await p.getByTestId("landing-page").waitFor();
    ok(new URL(p.url()).pathname === "/", `${old} membuka halaman gabungan, dan Kembali pulang ke beranda`);
    await p.goto(`${B}${old}?level=3`);
    await p.waitForURL((u) => u.pathname === `${old}/learn` && u.searchParams.get("level") === "3");
    ok(true, `${old}?level=3 tetap langsung ke kelasnya`);
    await p.context().close();
  }
  for (const [id, path] of [["kv-go-kanji", "/kanji/learn"], ["kv-go-words", "/vocabulary/learn"]]) {
    const p = await open(390);
    await p.getByTestId(id).click();
    await p.waitForURL((u) => u.pathname === path);
    ok(true, `${id} membuka ${path}`);
    await p.context().close();
  }
};

const size = async (w, l) => {
  const p = await open(w, l);
  await p.waitForFunction((t) => document.querySelector("h1")?.innerText.replace(/\s+/g, "") === t.replace(/\s+/g, ""), TITLES[l]);
  const bad = await p.evaluate(() => [...document.querySelectorAll(".kv :is(h1, h2, h3, h4, p, b, button, a, dt, dd, li, span, small)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest(".sr-only") && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 24)}`));
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const tiny = w > 700 ? [] : await p.evaluate(() => [...document.querySelectorAll(".kv button:not(.kv-say, .mcl-back)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && Math.min(r.width, r.height) < 38; }).map((e) => e.dataset.testid));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/kanji-vocabulary-${l}-${w}.png`, fullPage: true });
  ok(!wide && !bad.length && !tiny.length, `${l} ${w}: tanpa geser samping, tulisan terpotong, dan tombol terlalu kecil ${[...new Set([...bad, ...tiny])]}`);
  await p.context().close();
};
await strokes(); // sendirian: gerakannya dihitung terhadap waktu
await Promise.all([parts(), doors(), ...Object.keys(TITLES).map(async (l) => { for (const w of [320, 360, 390, 768, 1024, 1280, 1440]) await size(w, l); })]);
ok(!errors.length, `tidak ada galat halaman ${errors}`);
await browser.close();
