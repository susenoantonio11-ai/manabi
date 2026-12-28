// Buku kurikulum Persiapan JFT-Basic A2 (docs/192): 60 alamat QR, penjelasan, halaman buku dengan tanda Audio, kelas buku di Smart Classroom, dan soal buku di tab Latihan.
// Siapkan: cd backend && python -m scripts.e2e_my_learning, akun admin lokal (E2E_EMAIL, E2E_PASSWORD), dan paket buku (BOOK=buku-jft-a2.zip).
// Isi buku berhak cipta dan tidak ada di repo. Tanpa BOOK hanya penjelasan dan keadaan belum tersedia yang diuji. OUT, WIDTHS, BASE_URL opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = `${B}/about/kurikulum`;
const CLASS = `${B}/course/jft/book`;
const { OUT = "", BOOK = "" } = process.env;
const WIDTHS = (process.env.WIDTHS || "1440,390,360").split(",").map(Number);
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ADMIN = process.env.E2E_EMAIL || "admin-e2e@example.com";
const STUDENT = "MNB-TEST-0001";
const QRS = 60, PARTS = 6;
const SPOTS = ["jft-penerbit", "jft-cara", "jft-bagian-1", "jft-17", "jft-33", "jft-50", "jft-60", "jft-rujukan"];
const OUTLINE = JSON.parse(readFileSync(new URL("../frontend/src/components/about/curriculum-jft-outline.json", import.meta.url)));
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

async function open(W, who, lang = "id") {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", hasTouch: W < 700, extraHTTPHeaders: { origin: B } });
  c.setDefaultTimeout(12000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); }, lang);
  if (who) {
    const r = who.includes("@") ? await c.request.post(`${B}/api/v1/auth/login`, { data: { email: who, password: PASSWORD } }) : await c.request.post(`${B}/api/v1/student-portal/login`, { data: { student_id: who, password: PASSWORD } });
    if (!r.ok()) throw new Error(`gagal masuk ${who}: ${r.status()}`);
  }
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 300)}`));
  const shot = async (n, full = false) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png`, fullPage: full }); };
  const tidy = async (name, root) => { const m = await p.evaluate(messy, root); ok(!m.length, `${W} ${name}: rapi ${m.join(" | ")}`); };
  const wide = async (name) => { const n = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(n <= 0, `${W} ${name}: tanpa geser samping (${n})`); };
  return { c, p, t: (x) => p.getByTestId(x), shot, tidy, wide };
}
const ready = (p, id) => p.locator(`[data-testid=cu-book][data-section="${id}"][data-ready=true]`).waitFor();
const sounding = (p) => p.waitForFunction(() => { const a = document.querySelector("audio"); return a && !a.paused && a.currentTime > 0; }, null, { timeout: 8000 }).then(() => true, () => false);

async function overview(W, lang) {
  const { c, p, t, shot, tidy, wide } = await open(W, null, lang);
  await p.goto(`${PAGE}#jft-a2`);
  await t("cu-jft").waitFor();
  ok((await p.locator(".cu-week").count()) === PARTS, `${W} ${lang}: ${PARTS} bagian`);
  await t("cu-week-3").locator("summary").click();
  ok((await t("cu-week-3").locator("li a").count()) === OUTLINE.lessons.filter((l) => l.w === 3).length, `${W} ${lang}: isi bagian 3`);
  ok((await t("cu-books").getByRole("link", { name: /JFT-Basic A2/ }).count()) === 1, `${W} ${lang}: buku JFT ada di daftar buku`);
  await wide(`penjelasan ${lang}`);
  await tidy(`penjelasan ${lang}`, "[data-testid=curriculum]");
  await shot("penjelasan", true);
  await c.close();
}

async function qr() {
  const { c, p } = await open(390, null);
  await p.goto(`${PAGE}#jft-1`);
  const bad = [];
  for (const l of OUTLINE.lessons) {
    await p.evaluate((n) => { location.hash = n; }, `jft-${l.n}`);
    await p.locator(`[data-testid=cu-book][data-section="jft-${l.n}"]`).waitFor().catch(() => bad.push(l.n));
  }
  ok(OUTLINE.lessons.length === QRS && !bad.length, `${QRS} alamat QR dikenali tanpa login ${bad.join(",")}`);
  await c.close();
}

// Sebelum paket diunggah: kelasnya terbuka dengan judul 60 pertemuan, isinya ditulis belum ada.
async function empty(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(`${CLASS}?view=class&tab=class&lesson=jft-3`);
  await t("class-shell").waitFor();
  await t("jft-book-none").waitFor();
  ok((await t("jft-book-lesson").count()) === 0, `${W} tanpa paket: keadaan belum diunggah, bukan isi contoh`);
  await wide("kelas kosong");
  await shot("kelas-kosong");
  await c.close();
}

async function upload() {
  const { c, p, t } = await open(1440, ADMIN);
  await p.goto(`${PAGE}#jft-a2`);
  await t("cu-upload").setInputFiles(BOOK);
  const done = await p.waitForFunction(async () => (await (await fetch("/api/v1/site/curriculum?book=jft-a2")).json()).version, null, { timeout: 170000, polling: 2000 }).then(() => true, () => false);
  ok(done, `paket diunggah ${done ? "" : await p.locator(".cu-error").allInnerTexts()}`);
  ok((await t("cu-file-jft-pdf-1").count()) === 1 && (await t("cu-file-jft-voiced-1").count()) === 0 && (await t("cu-file-pdf").count()) === 0, "panel unduh berisi satu PDF buku JFT saja");
  await c.close();
}

async function reader(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(`${PAGE}#jft-33`);
  await ready(p, "jft-33");
  await p.waitForTimeout(500);
  await wide("buku");
  const fit = await p.evaluate(() => { const h = document.querySelector("[data-testid=cu-pages]"); const l = h.shadowRoot.querySelector(".lbr").getBoundingClientRect(); const b = h.getBoundingClientRect(); return l.width > 200 && l.left >= b.left - 1 && l.right <= b.right + 1; });
  ok(fit, `${W} halaman buku muat di lebarnya`);
  await shot("buku");
  const marks = await p.evaluate(() => document.querySelector("[data-testid=cu-pages]").shadowRoot.querySelectorAll(".at[data-a]").length);
  ok(marks >= 15, `${W} tanda Audio di soal mendengar (${marks})`);
  await p.locator(".at[data-a]").first().click();
  ok(await sounding(p), `${W} tanda Audio berbunyi`);
  for (const id of SPOTS) {
    await p.evaluate((x) => { location.hash = x; }, id);
    await ready(p, id);
    await p.waitForTimeout(200);
    await wide(id);
  }
  await c.close();
}

async function classroom(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(`${CLASS}?view=class&tab=class&lesson=jft-33`);
  await t("class-shell").waitFor();
  await t("book-lesson").waitFor();
  await p.waitForTimeout(500);
  ok((await t("book-lesson").getAttribute("data-section")) === "jft-33", `${W} kelas membuka pertemuan 33 di buku`);
  await wide("kelas");
  await shot("kelas-materi");
  if (W > 1000) {
    const parts = await p.locator("[data-testid^=roadmap-module-]").count();
    ok(parts === PARTS, `roadmap menurut ${PARTS} bagian buku (${parts})`);
    ok((await p.locator("[data-testid^=roadmap-lesson-jft-]").count()) === OUTLINE.lessons.filter((l) => l.w === 3).length, "bagian yang terbuka memuat pertemuannya");
  }
  // Tab Latihan: soal mendengar pertemuan ini dengan suara dari paket buku.
  await p.goto(`${CLASS}?view=class&tab=practice&lesson=jft-33`);
  await t("practice-lead").waitFor();
  const lead = await t("practice-lead").innerText();
  await t("practice-start").click();
  await t("practice-run").waitFor();
  // Suara latihan tidak dipasang di halaman, jadi dicatat lewat play()
  await p.evaluate(() => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__clip = this; return play.call(this); }; });
  await t("practice-play").click();
  const heard = await p.waitForFunction(() => window.__clip && !window.__clip.paused && window.__clip.currentTime > 0, null, { timeout: 8000 }).then(() => true, () => false);
  ok(parseInt(lead, 10) >= 15 && heard, `${W} soal mendengar buku berbunyi (${lead.slice(0, 60)})`);
  ok((await t("jft-book-script").count()) === 0, `${W} naskah suara belum tampil sebelum dijawab`);
  await t("practice-option").first().click();
  await t("practice-why").waitFor();
  ok((await t("jft-book-script").count()) === 1, `${W} naskah suara tampil sesudah dijawab`);
  await wide("latihan");
  await shot("kelas-latihan");
  // Soal tertulis: kata yang ditanyakan tanpa cara baca.
  await p.goto(`${CLASS}?view=class&tab=practice&lesson=jft-11`);
  await t("practice-start").click();
  await t("practice-run").waitFor();
  ok((await t("practice-stem").locator("rt").count()) === 0 || !(await t("practice-stem").innerHTML()).match(/【[^】]*<rt/), `${W} kata yang ditanyakan tanpa furigana`);
  await wide("latihan tertulis");
  await c.close();
}

async function guest() {
  const { c, p, t } = await open(390, null);
  await p.goto(`${PAGE}#jft-7`);
  await p.locator('[data-testid=cu-book][data-section="jft-7"]').waitFor();
  ok((await p.locator("[data-testid=cu-pages]").count()) === 0, "tamu melihat judul pertemuan, bukan isi buku");
  await p.goto(`${CLASS}?view=class&tab=class&lesson=jft-7`);
  await p.waitForURL(/\/login/);
  ok((await t("jft-book-lesson").count()) === 0, "tamu di kelas buku diarahkan masuk");
  await c.close();
}

for (const W of WIDTHS) await overview(W, "id");
await overview(1440, "en");
await overview(360, "ja");
await qr();
if (BOOK) {
  await upload();
  await guest();
  for (const W of WIDTHS) { await reader(W); await classroom(W); }
} else for (const W of WIDTHS) await empty(W);
await browser.close();
console.log(failed ? `GAGAL ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
