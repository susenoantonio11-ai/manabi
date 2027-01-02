// Latihan per materi di tab Latihan Smart Classroom (docs/128): enam kelas di komputer dan ponsel. Setiap layar diperiksa dari tulisan
// yang bertumpuk, keluar kotak, atau geser samping. Lalu satu latihan Grammar dikerjakan sampai hasil dan ulangannya, dan menu Soal
// JLPT dan Soal JFT diperiksa menurut program siswa.
// Mengubah data: jalankan di lingkungan lokal. Butuh akun admin dan seed baru. BASE_URL, OUT, ONLY=<kelas>|run|program opsional.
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
const messy = (p) => p.evaluate(() => {
  const out = [], rects = [];
  const vis = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return false; } return true; };
  for (const R of document.querySelectorAll(".mpr")) {
    const w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) {
      const t = n.textContent.trim(), e = n.parentElement;
      if (!t || e.closest(".sr-only, option, rt, svg") || !vis(e)) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      const sc = e.closest(".mpr-passage, .avr-chalk")?.getBoundingClientRect();
      for (const b of r.getClientRects()) {
        if (b.width < 1 || (sc && (b.bottom > sc.bottom || b.top < sc.top))) continue;
        if (b.left < -0.5 || b.right > innerWidth + 0.5) out.push(`KELUAR LAYAR "${t.slice(0, 30)}"`);
        const box = e.closest("button, a, li, label, p, h2, h3");
        if (box && getComputedStyle(box).display !== "inline") { const c = box.getBoundingClientRect(); if (b.left < c.left - 1 || b.right > c.right + 1 || (box.matches("button") && (b.top < c.top - 1 || b.bottom > c.bottom + 1))) out.push(`KELUAR KOTAK "${t.slice(0, 30)}" di ${box.className || box.tagName}`); }
        rects.push({ b, e, t });
      }
    }
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const A = rects[i], Z = rects[j]; if (A.e === Z.e || (A.e.closest("ruby") && A.e.closest("ruby") === Z.e.closest("ruby"))) continue;
    const x = Math.min(A.b.right, Z.b.right) - Math.max(A.b.left, Z.b.left), y = Math.min(A.b.bottom, Z.b.bottom) - Math.max(A.b.top, Z.b.top);
    if (x > 2 && y > Math.min(A.b.height, Z.b.height) * 0.35) out.push(`TUMPUK "${A.t.slice(0, 20)}" x "${Z.t.slice(0, 20)}"`);
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push("GESER SAMPING " + document.documentElement.scrollWidth);
  return [...new Set(out)].slice(0, 8);
});

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
async function open(W, lang = "id") {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", reducedMotion: "reduce", hasTouch: W < 700 });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => { localStorage.setItem("manabi.locale", l); addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); }, lang);
  await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 200)}`));
  const look = async (n) => { await p.waitForTimeout(300); const m = await messy(p); ok(!m.length, `${n} ${W} ${lang}: rapi ${m.join(" | ")}`); if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png`, fullPage: true }); };
  return { c, p, t: (x) => p.getByTestId(x), look };
}

// ------------------------------------------------------------------ data uji: soal tentang ～ばかり, dua di antaranya di folder JFT
const main = await open(1440);
const api = async (path, data) => { const r = data ? await main.c.request.post(`${B}/api/v1/${path}`, { data }) : await main.c.request.get(`${B}/api/v1/${path}`); if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`); return r.json(); };
const point = (await api("grammar")).find((g) => g.pattern === "～ばかり");
if (!point) throw new Error("Pola ～ばかり tidak ada. Jalankan seed dulu.");
const scope = { kind: "grammar", material: `grammar:${point.id}`, grammar_id: point.id };
const total = async (exam) => (await api("practice/material/overview", { ...scope, exam })).forms.reduce((n, f) => n + f.all, 0);
if ((await total("jlpt")) < 6) {
  const add = (stem_ja, texts, extra = {}) => api("questions", { category: "grammar", question_type: "fill_blank", stem_ja, options: texts.map((text_ja) => ({ text_ja })), correct_position: 1, explanation: `Jawabannya ${texts[0]}. ばかり dipakai untuk hal yang sama terus-menerus.`, verification_status: "verified", ...extra });
  const W = ["ばかり", "だけ", "しか", "まで"];
  for (const s of ["弟は肉（　）食べて、野菜を食べない。", "彼は毎日ゲーム（　）している。", "この店のお客さんは学生（　）だ。", "母は心配（　）しています。", "うちの子は漫画（　）読んで、教科書を開こうとしない。", "弟は甘い物（　）買ってくる。"]) await add(s, W);
  await add("休みの日は ＿＿ ＿＿ ★ ＿＿ いる。", ["ばかり", "テレビ", "見て", "家で"], { question_type: "sentence_order" });
  const folder = (await api("media/browse")).folders.find((f) => f.name === "Soal JFT") ?? (await api("media/folders", { name: "Soal JFT" }));
  for (const s of ["あの人は文句（　）言う。", "最近、雨（　）降っています。"]) await add(s, W, { folder_id: folder.id });
}
ok((await total("jlpt")) >= 6 && (await total("jft")) === 2, "soal JLPT dan JFT dihitung terpisah");
const G = `/grammar/learn?view=class&tab=practice&level=${point.jlpt_level}&point=${point.id}`;

// ------------------------------------------------------------------ enam kelas
const CLASSES = {
  grammar: [G, ["jlpt", "jft", "form", "pattern", "flashcard"], "grammar-drill"],
  kanji: ["/kanji/learn?view=class&tab=practice&module=1", ["jlpt", "jft", "quiz", "writing"], "kanji-drill"],
  vocabulary: ["/vocabulary/learn?view=class&tab=practice&level=5", ["jlpt", "jft", "reading", "meaning", "flashcard"], "vocabulary-drill"],
  reading: ["/practice/reading/class?view=class&tab=practice&level=4", ["jlpt", "jft", "speed", "quiz", "flashcard"], "reading-drill"],
  choukai: ["/practice/choukai/learning/class?view=class&tab=practice&talk=clinic", ["jlpt", "jft", "quick", "numbers", "flashcard"], "choukai-drill"],
  intro: ["/course/introduce-to-japanese/class?lesson=h2&tab=practice", ["quiz", "listen", "arrange", "care", "cards"], "intro-drill"],
};
async function visit(name, W, lang) {
  const { c, p, t, look } = await open(W, lang);
  const [url, modes, id] = CLASSES[name];
  await p.goto(B + url);
  for (const m of modes) {
    const b = t(`${id}-${/^(jlpt|jft)$/.test(m) ? "exam-" : ""}${m}`);
    await b.click();
    await p.waitForFunction((e) => e.getAttribute("aria-pressed") === "true" && !document.querySelector(".mpr-wait"), await b.elementHandle());
    await look(`${name}-${m}`);
    const go = t("practice-start");
    if (/^(jlpt|jft|speed)$/.test(m) || !(await go.count())) continue;
    await go.click();
    await t("practice-end").waitFor();
    await look(`${name}-${m}-kerja`);
    const option = t("practice-option").first();
    if (await option.count()) {
      if (await option.isDisabled()) await p.waitForFunction(() => !document.querySelector("[data-testid=practice-option]").disabled, null, { timeout: 15000 });
      await option.click(); await t("practice-why").waitFor(); await look(`${name}-${m}-jawab`);
    } else if (await t("practice-card").count()) { await t("practice-card").click(); await look(`${name}-${m}-balik`); }
    const answered = await option.count();
    await t("practice-end").click();
    // Diakhiri tanpa menjawab = langsung kembali ke pilihan latihan
    if (answered) { await look(`${name}-${m}-hasil`); await t("practice-fresh").click(); }
    await go.waitFor();
  }
  await c.close();
}

// ------------------------------------------------------------------ satu latihan sampai selesai
async function run(W) {
  const { c, p, t, look } = await open(W);
  await p.goto(B + G);
  await t("practice-setup-jlpt").waitFor();
  await t("practice-count-5").click();
  ok(/5/.test(await t("practice-start").innerText()), "memilih 5 soal");
  await t("practice-count").fill("999");
  ok(Number(await t("practice-count").inputValue()) === (await total("jlpt")), "jumlah yang terlalu besar memakai semua soal yang ada");
  await t("practice-count").fill("3");
  await t("practice-start").click();
  for (let i = 0; i < 3; i++) {
    await t("practice-option").first().waitFor();
    if (!i) await look("run-soal");
    // Soal pertama selalu dijawab salah
    const wrong = t("practice-option").filter({ hasNotText: "ばかり" }).first();
    await (i ? t("practice-option").first() : wrong).click();
    await t("practice-why").waitFor();
    if (!i) await look("run-pembahasan");
    await t("practice-next").click();
  }
  await look("run-hasil");
  ok(/dari 3/.test(await p.locator(".mpr-result h2").innerText()), "hasil dari tiga soal");
  await t("practice-redo").click();
  await t("practice-option").first().click();
  await t("practice-why").waitFor();
  await t("practice-end").click();
  await t("practice-fresh").click();
  await t("practice-setup-jlpt").waitFor();
  if (W > 1100) ok(/\/3/.test(await t("roadmap-score").first().innerText()), "nilai terakhir tampil di roadmap, ulangan tidak menimpanya");
  await c.close();
}

// ------------------------------------------------------------------ menu ujian menurut program siswa
async function program(W, lang) {
  const { c, p, t, look } = await open(W, lang);
  let mine = ["jft"];
  await p.route("**/practice/material/exams", (r) => r.fulfill({ json: mine }));
  await p.goto(B + G);
  await t("practice-setup-jft").waitFor();
  ok(true, "siswa JFT langsung membuka Soal JFT");
  await t("grammar-drill-exam-jlpt").click();
  await t("practice-locked-jlpt").waitFor();
  ok((await t("practice-start").count()) === 0, "Soal JLPT tetap terlihat, isinya keterangan tanpa soal");
  await look("program-jlpt");
  mine = [];
  await p.goto(B + G);
  await t("practice-setup-form").waitFor();
  await t("grammar-drill-exam-jft").click();
  await t("practice-locked-jft").waitFor();
  ok(true, "tanpa program ujian: kedua menu berisi keterangan");
  await c.close();
}

const jobs = [];
for (const name of Object.keys(CLASSES)) if (!ONLY || ONLY === name) jobs.push(() => visit(name, 360, "id"), () => visit(name, 1440, "id"), () => visit(name, 390, "en"));
if (!ONLY || ONLY === "run") jobs.push(async () => { await run(1440); await run(360); }); // bergantian: latihan baru menutup latihan lama di akun yang sama
if (!ONLY || ONLY === "program") jobs.push(() => program(1440, "id"), () => program(360, "ja"), () => program(390, "en"));
await Promise.all([1, 2, 3].map(async () => { for (let j; (j = jobs.shift()); ) await j().catch((e) => ok(false, String(e).slice(0, 400))); }));
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA LULUS");
process.exit(failed ? 1 : 0);
