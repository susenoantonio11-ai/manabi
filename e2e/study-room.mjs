// Ruang Belajar 自習室 (docs/127). Bagian 1: setiap kelas JLPT dan bagian JFT dengan soal contoh, semua alat dibuka, dan setiap layarnya diperiksa
// dari tulisan yang bertumpuk, keluar kotak, atau geser samping. Bagian 2: sesi sungguhan, dari bantuan sampai pulang dari pelajaran.
// Butuh akun admin lokal dan soal grammar yang sudah tayang. BASE_URL, OUT, ONLY=phone|desktop|real opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
const ONLY = process.env.ONLY || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };

/** Tulisan yang keluar layar, keluar kotaknya, atau bertumpuk. */
const messy = (p, root = ".rb") => p.evaluate((root) => {
  const out = [], rects = [];
  const vis = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0" || s.clipPath !== "none") return false; } return true; };
  const layer = (e) => { for (let x = e; x; x = x.parentElement) { const q = getComputedStyle(x).position; if (q === "fixed" || q === "sticky") return x; } return null; };
  const W = innerWidth;
  for (const R of document.querySelectorAll(root)) {
    const w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) {
      const t = n.textContent.trim(); const e = n.parentElement;
      if (!t || e.closest(".sr-only, option, [aria-hidden] text, rt") || !vis(e)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) {
        if (b.width < 1) continue;
        if (b.left < -0.5 || b.right > W + 0.5) out.push(`KELUAR LAYAR "${t.slice(0, 30)}" ${Math.round(b.left)}..${Math.round(b.right)}`);
        const box = e.closest("button, .rb-btn, li, label, p, h1, h2, h3, .rb-ln, dd, dt, section, header, td");
        if (box) { const c = box.getBoundingClientRect(); if (b.left < c.left - 1 || b.right > c.right + 1 || (box.matches("button, .rb-btn") && (b.top < c.top - 1 || b.bottom > c.bottom + 1))) out.push(`KELUAR KOTAK "${t.slice(0, 30)}" di ${box.className || box.tagName}`); }
        const sc = e.closest(".rb-desk, .scr-dict-words, .mss-body"); if (sc) { const c = sc.getBoundingClientRect(); if (b.bottom > c.bottom || b.top < c.top) continue; }
        rects.push({ b, e, t, l: layer(e) });
      }
    }
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const A = rects[i], B = rects[j]; if (A.l !== B.l || A.e === B.e || (A.e.closest("ruby") && A.e.closest("ruby") === B.e.closest("ruby"))) continue;
    const x = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left), y = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
    const h = Math.min(A.b.height, B.b.height);
    if (x > 2 && y > h * 0.35) out.push(`TUMPUK "${A.t.slice(0, 20)}" x "${B.t.slice(0, 20)}" ${Math.round(x)}x${Math.round(y)}`);
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push("GESER SAMPING " + document.documentElement.scrollWidth);
  return [...new Set(out)].slice(0, 12);
}, root);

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
  const look = async (n, full = true) => { await p.waitForTimeout(450); const m = await messy(p); ok(!m.length, `${n} ${W} ${lang}: rapi ${m.join(" | ")}`); if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png`, fullPage: full }); };
  for (const cat of cats) {
    const [exam, k] = cat.includes(":") ? cat.split(":") : ["jlpt", cat]; const n = (x) => `${exam}-${k}-${x}`;
    await p.goto(`${B}/exam/study?exam=${exam}&level=3&class=${k}`);
    await t("study-sample").click(); await t("study-question").waitFor(); await p.waitForTimeout(900);
    if (k === "listening") { for (const i of [1, 2]) { await t("study-play").click(); await p.waitForFunction((i) => !document.querySelector(`[data-testid="ladder-${i}"]`).disabled, i, { timeout: 15000 }); }
      await t("ladder-1").click(); await p.waitForTimeout(500); await look(n("kunci")); await t("ladder-3").click(); await p.waitForTimeout(500); await look(n("naskah")); }
    await t("study-translate").click(); await more(); await p.waitForTimeout(400); await look(n("alat"));
    await t("study-font").click(); await more(); await t("study-red").click();
    for (let i = 0; i < 3; i++) if (await t("study-hint-next").isEnabled()) { await t("study-hint-next").click(); await p.waitForTimeout(250); }
    await look(n("petunjuk"));
    await more(); await t("study-red").click();
    for (const x of ["dict", "ask", "notes"]) { if (x === "dict") await t("study-dict").click(); else await t(`desk-${x}`).click(); await p.waitForTimeout(500); await look(n("meja-" + x), false); }
    if (await t("desk-close").isVisible()) await t("desk-close").click();
    await p.locator(".rb-options button:not([aria-disabled])").last().click(); await t("study-outcome").waitFor(); await p.waitForTimeout(1300);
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
