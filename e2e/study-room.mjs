// Ruang Belajar 自習室 (docs/127). Bagian 1: setiap kelas JLPT dan bagian JFT dengan soal contoh, semua alat dibuka, dan setiap layarnya diperiksa
// dari tulisan yang bertumpuk, keluar kotak, atau geser samping. Bagian 2: sesi sungguhan, dari bantuan sampai pulang dari pelajaran.
// Butuh akun admin lokal dan soal grammar yang sudah tayang. BASE_URL, OUT, ONLY=phone|desktop|real opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { messy as findMessy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
const ONLY = process.env.ONLY || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };

const messy = (p, root = ".rb") => p.evaluate(findMessy, root);
/** Tulisan yang warnanya hampir sama dengan latar terdekatnya (docs/233). Tanpa latar = ruang biru tua. */
const unreadable = (p) => p.evaluate(() => {
  const light = (c) => { const m = c.match(/[\d.]+/g)?.map(Number); if (c.startsWith("lab(")) return m[0] / 100; return m && (m[3] ?? 1) > 0.5 ? (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 : null; };
  const bad = new Set();
  for (const e of document.querySelectorAll(".px *")) {
    if (!e.offsetParent || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    let back = null;
    for (let x = e; x && back === null; x = x.parentElement) { const s = getComputedStyle(x), g = s.backgroundImage.includes("gradient") && s.backgroundImage.match(/rgba?\([^)]+\)/); back = light(g ? g[0] : s.backgroundColor); }
    if (Math.abs((light(getComputedStyle(e).color) ?? 1) - (back ?? 0.1)) < 0.3) bad.add(`${e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`);
  }
  return [...bad].slice(0, 6);
});

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
async function open(W, lang) {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", reducedMotion: "reduce", hasTouch: W < 700 });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); }, lang);
  await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 200)}`));
  // Terjemahan memakai AI: di tes diisi kalimat panjang untuk memeriksa tata letaknya
  await p.route("**/study/reader", async (r) => { const q = r.request().postDataJSON(); if (!q.translate) return r.continue(); const j = await (await r.fetch({ postData: JSON.stringify({ ...q, translate: false }) })).json(); j.sentences.forEach((s) => (s.translation = "Terjemahan contoh yang cukup panjang untuk satu kalimat di ponsel")); j.translated = true; await r.fulfill({ json: j }); });
  return { c, p, t: (x) => p.getByTestId(x) };
}

async function tour(W, lang, cats) {
  const { c, p, t } = await open(W, lang);
  /** "Lainnya" hanya ada di layar sempit. */
  const more = async () => { if (await t("study-more").isVisible()) await t("study-more").click(); };
  const look = async (n, full = true) => { await p.waitForTimeout(450); const m = await messy(p); ok(!m.length, `${n} ${W} ${lang}: rapi ${m.join(" | ")}`); const u = await unreadable(p); ok(!u.length, `${n} ${W} ${lang}: tulisannya terbaca ${u.join(" | ")}`); if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png`, fullPage: full }); };
  const boxed = new Set();
  for (const cat of cats) {
    const [exam, k] = cat.includes(":") ? cat.split(":") : ["jlpt", cat]; const n = (x) => `${exam}-${k}-${x}`;
    await p.goto(`${B}/exam/study?exam=${exam}&level=2&class=${k}`);
    await t("study-sample").click(); await t("study-question").waitFor(); await p.waitForTimeout(900);
    if (k === "listening") { await t("ladder-2").click({ force: true }); await p.waitForTimeout(300); ok(!(await p.locator(".rb-body .rb-text.is-small").count()) && (await p.getByText(/2 kali dulu|twice first|2回聞いて/).count()) > 0, `${n("naskah")} ${W}: lambang terkunci memberi tahu syaratnya`);
      ok(!(await t("ladder-1").count()), `${n("kunci")} ${W}: lambang Kata kunci sudah dihapus`);
      for (const i of [1, 2]) { await t("study-play").click(); await p.waitForTimeout(600); await p.waitForFunction((x) => x === 1 ? document.querySelector(".rb-body audio").paused : document.querySelector('[data-testid="ladder-2"]').getAttribute("aria-disabled") !== "true", i, { timeout: 15000 }); await p.waitForTimeout(200); }
      await t("ladder-2").click(); await p.waitForTimeout(500); await look(n("naskah")); await t("ladder-3").click(); await p.waitForTimeout(600); await look(n("arti")); }
    if (await t("study-script").isVisible()) {
      // Naskah yang panjang digulung di dalam kotaknya, halamannya tidak memanjang
      boxed.add(n("gulung"));
      const box = await t("study-script").evaluate((e) => { const d = document.documentElement, was = d.scrollHeight, one = e.lastElementChild, add = Array.from({ length: 30 }, () => e.appendChild(one.cloneNode(true))); const r = { h: e.clientHeight, inner: e.scrollHeight, grow: d.scrollHeight - was, side: e.scrollWidth - e.clientWidth }; e.scrollTop = 9999; r.top = e.scrollTop; add.forEach((x) => x.remove()); return r; });
      ok(box.h <= 345 && box.inner > box.h && box.top > 0 && box.grow < 345 && box.side <= 0, `${n("gulung")} ${W}: naskah atau bacaan digulung di dalam kotaknya ${JSON.stringify(box)}`);
      await t("script-full").click(); await p.waitForTimeout(300);
      const big = await p.locator(".fv-read.is-big").evaluate((e, listen) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width - innerWidth, r.height - innerHeight, !listen || e.querySelector("audio") ? 0 : 1, e.scrollWidth - e.clientWidth].map(Math.round); }, k === "listening");
      ok(big.every((x) => Math.abs(x) <= 1), `${n("layar-penuh")} ${W}: naskah dan artinya memenuhi layar, audionya ikut ${big}`);
      await p.keyboard.press("Escape"); await t("script-full").waitFor(); ok(!(await p.locator(".fv-read.is-big").count()), `${n("layar-penuh")} ${W}: Esc kembali ke soal`);
    }
    if (k === "reading" && exam === "jlpt") ok(boxed.has(n("gulung")), `${n("gulung")} ${W}: bacaan berada di dalam kotak`);
    ok(!(await p.locator(".rb-ln .rb-say").count()), `${n("suara")} ${W}: tidak ada ikon suara di setiap baris`);
    if (k !== "listening") await t("study-translate").click(); await more(); await p.waitForTimeout(400); await look(n("alat"));
    // Ukuran huruf: 100%, 125%, 150%, lalu kembali. Bacaan, soal, dan pilihan benar-benar membesar
    const font = async () => { if (!(await t("study-font").isVisible())) await more(); await t("study-font").click(); await p.waitForTimeout(200); };
    const sizes = () => p.evaluate(() => [".rb-script .rb-ln", ".fv-ask .rb-text:not(.is-small), .rb-body .rb-text:not(.is-small)", ".rb-options b"].map((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.offsetParent); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; }));
    while ((await t("study-font").getAttribute("aria-pressed")) === "true") await font();
    const s1 = await sizes(); await font(); const s2 = await sizes(); await font(); const s3 = await sizes(); await look(n("huruf-150"));
    ok(s1[2] > 0 && s1.every((x, i) => !x || (Math.abs(s2[i] / x - 1.25) < 0.02 && Math.abs(s3[i] / x - 1.5) < 0.02)), `${n("huruf")} ${W}: ukuran huruf membesar ${s1} -> ${s2} -> ${s3}`);
    await font(); ok(String(await sizes()) === String(s1), `${n("huruf")} ${W}: kembali ke ukuran awal`);
    await font(); await more(); await t("study-red").click();
    for (let i = 0; i < 3; i++) if (await t("study-hint-next").isEnabled()) { await t("study-hint-next").click(); await p.waitForTimeout(250); }
    await look(n("petunjuk"));
    await more(); await t("study-red").click();
    for (const x of ["dict", "ask", "notes"]) { if (x === "dict") await t("study-dict").click(); else await t(`desk-${x}`).click(); await p.waitForTimeout(500); await look(n("meja-" + x), false); }
    if (await t("desk-close").isVisible()) await t("desk-close").click();
    await p.locator(".rb-options button:not([aria-disabled])").last().click(); await t("study-outcome").waitFor(); await p.waitForTimeout(1300);
    // Naskah audio tidak terbuka sendiri sesudah dijawab: hanya lewat lambang Naskah atau Arti
    if (k === "listening") { await t("ladder-0").click(); await p.waitForTimeout(300); ok(!(await p.locator(".rb-read .rb-text.is-small, .rb-body .rb-text.is-small").count()), `${n("naskah")} ${W}: naskah tertutup sesudah dijawab`);
      await t("ladder-2").click(); await p.waitForTimeout(600); ok((await p.locator(".rb-body .rb-text.is-small").count()) > 0, `${n("naskah")} ${W}: naskah terbuka lewat lambangnya`); await t("ladder-0").click(); }
    await look(n("jawab"));
    // Blok kata, lalu toolbar My Favorite
    await p.evaluate(() => { scrollTo(0, 0); const e = document.querySelector(".fv-ask .rb-ln [lang=ja] ruby, .rb-ln [lang=ja]"); e.scrollIntoView({ block: "center" }); const r = document.createRange(); r.selectNodeContents(e); getSelection().removeAllRanges(); getSelection().addRange(r); });
    await t("collect-toolbar").waitFor(); await p.waitForTimeout(400); ok(!(await messy(p, "[data-testid=collect-toolbar]")).length, `${n("blok")} ${W} ${lang}: tombol Favorit rapi`);
    await look(n("blok"), false); await p.evaluate(() => getSelection().removeAllRanges()); await p.waitForTimeout(400);
    await t("tool-fullscreen").click(); await p.waitForTimeout(400); await look(n("penuh"), false); await t("tool-fullscreen").click().catch(() => {});
    await p.waitForTimeout(300); await t("study-font").evaluate((e) => e.click());
    await t("study-next").click(); await t("mode-bare").click(); await look(n("tanpa"));
    await p.locator(".rb-options button").first().click(); await t("study-outcome").waitFor();
    await t("study-result").click(); await t("study-done").waitFor(); await look(n("selesai")); await t("done-back").click(); await t("mode-help").click();
  }
  await c.close();
}

const phone = [[360, "id", ["grammar", "kanji", "vocabulary"]], [360, "id", ["reading", "listening", "jft:vocabulary"]], [360, "en", ["kanji", "grammar", "listening"]], [360, "ja", ["reading", "vocabulary", "jft:reading"]], [390, "id", ["jft:grammar", "jft:listening", "reading"]]];
const desktop = [[1440, "id", ["grammar", "reading", "listening"]], [820, "en", ["kanji", "jft:vocabulary"]]];
if (!ONLY || ONLY === "phone") await Promise.all(phone.map((x) => tour(...x)));
if (!ONLY || ONLY === "desktop") await Promise.all(desktop.map((x) => tour(...x)));

if (!ONLY || ONLY === "real") {
  const { c, p, t } = await open(1440, "id");
  const s = await (await c.request.post(`${B}/api/v1/practice/sessions`, { data: { mode: "learning", count: 6, filters: { categories: ["grammar"] } } })).json();
  const now = async () => (await c.request.get(`${B}/api/v1/practice/sessions/${s.id}`)).json();
  await p.goto(`${B}/exam/study?exam=jlpt&level=1&class=grammar&s=${s.id}`);
  await t("study-question").waitFor();
  const id = await t("study-question").getAttribute("data-question");
  const item = async () => (await now()).items.find((x) => x.question_id === id);
  ok(!(await item()).answer?.correct_option_id, "kunci belum dikirim sebelum dijawab");
  await t("study-hint-next").click();
  await p.waitForFunction(() => /1/.test(document.querySelector('[data-testid="study-hint"]')?.textContent ?? ""));
  await p.waitForTimeout(800);
  ok((await now()).config.study?.[id]?.help === true || (await now()).config.study?.[id]?.hints > 0, "petunjuk tercatat sebagai bantuan di server");
  await p.locator(".rb-options button:not([aria-disabled])").first().click();
  await t("study-outcome").waitFor();
  await t("desk-notes").click();
  await t("study-note").fill("catatan uji");
  await p.waitForTimeout(2000);
  const done = await item();
  const right = done.options.findIndex((o) => o.id === done.answer.correct_option_id) + 1;
  await t("study-redo").click();
  await t("study-outcome").waitFor({ state: "detached" });
  await t(`study-option-${right}`).click();
  await t("study-outcome").waitFor();
  ok((await t("study-outcome").getAttribute("data-state")) === "alone", "diulang tanpa bantuan = bisa sendiri");
  await p.reload();
  await t("study-outcome").waitFor();
  ok((await t("study-question").getAttribute("data-question")) === id && (await t("study-outcome").getAttribute("data-state")) === "alone", "muat ulang tetap di soal dan hasil yang sama");
  for (const [name, back] of [["Kembali di pelajaran", () => t("class-back").first().click()], ["kembali browser", () => p.goBack()]]) {
    await t("study-lesson").click();
    await p.waitForURL(/from=/);
    await t("class-back").first().waitFor();
    await p.waitForTimeout(1500);
    await back();
    await t("study-question").waitFor();
    ok((await t("study-question").getAttribute("data-question")) === id, `${name}: pulang ke soal yang sama`);
  }
  await t("desk-notes").click();
  await p.waitForFunction(() => document.querySelector('[data-testid="study-note"]')?.value === "catatan uji");
  ok(true, "catatan tersimpan");
  await c.close();
}

await browser.close();
console.log(failed ? `${failed} gagal` : "semua lolos");
process.exit(failed ? 1 : 0);
