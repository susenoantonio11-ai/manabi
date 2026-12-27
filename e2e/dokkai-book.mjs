// Buku kurikulum 読解 N5 (docs/161): 40 alamat QR, penjelasan, pemutar suara, bacaan utama, susunan Reading Smart Classroom per minggu, dan soal buku di tab Latihan.
// Siapkan: cd backend && python -m scripts.e2e_my_learning, akun admin lokal (E2E_EMAIL, E2E_PASSWORD), dan paket buku (BOOK=buku-dokkai-n5.zip).
// Isi buku berhak cipta dan tidak ada di repo. Tanpa BOOK hanya penjelasan dan keadaan belum tersedia yang diuji. OUT, WIDTHS, BASE_URL opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = `${B}/about/kurikulum`;
const CLASS = `${B}/practice/reading/class`;
const { OUT = "", BOOK = "" } = process.env;
const WIDTHS = (process.env.WIDTHS || "1440,390,360").split(",").map(Number);
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ADMIN = process.env.E2E_EMAIL || "admin-e2e@example.com";
const STUDENT = "MNB-TEST-0001";
const QRS = 40, WEEKS = 8, GATES = [10, 20, 30, 40];
const SPOTS = ["d5-penerbit", "d5-cara", "d5-minggu-1", "d5-10", "d5-14", "d5-24", "d5-40", "d5-rujukan"];
const OUTLINE = JSON.parse(readFileSync(new URL("../frontend/src/components/about/curriculum-d5-outline.json", import.meta.url)));
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

async function open(W, who, lang = "id") {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", hasTouch: W < 700, extraHTTPHeaders: { origin: B } });
  c.setDefaultTimeout(12000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } }, lang);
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
  await p.goto(`${PAGE}#dokkai-n5`);
  await t("cu-d5").waitFor();
  ok((await p.locator(".cu-week").count()) === WEEKS, `${W} ${lang}: ${WEEKS} minggu`);
  await t("cu-week-3").locator("summary").click();
  ok((await t("cu-week-3").locator("li a").count()) === OUTLINE.lessons.filter((l) => l.w === 3).length, `${W} ${lang}: isi minggu 3`);
  ok((await t("cu-books").getByRole("link", { name: /読解 N5/ }).count()) === 1, `${W} ${lang}: buku 読解 N5 ada di daftar buku`);
  await wide(`penjelasan ${lang}`);
  await tidy(`penjelasan ${lang}`, "[data-testid=curriculum]");
  await shot("penjelasan", true);
  await c.close();
}

async function qr() {
  const { c, p } = await open(390, null);
  await p.goto(`${PAGE}#d5-1`);
  const bad = [];
  for (const l of OUTLINE.lessons) {
    await p.evaluate((n) => { location.hash = n; }, `d5-${l.n}`);
    await p.locator(`[data-testid=cu-book][data-section="d5-${l.n}"]`).waitFor().catch(() => bad.push(l.n));
  }
  ok(OUTLINE.lessons.length === QRS && !bad.length, `${QRS} alamat QR dikenali tanpa login ${bad.join(",")}`);
  await c.close();
}

async function upload() {
  const { c, p, t } = await open(1440, ADMIN);
  await p.goto(`${PAGE}#dokkai-n5`);
  await t("cu-upload").setInputFiles(BOOK);
  const done = await p.getByText(/Buku sudah tayang/).waitFor({ timeout: 170000 }).then(() => true, () => false);
  ok(done, `paket diunggah ${done ? "" : await p.locator(".cu-error").allInnerTexts()}`);
  ok((await t("cu-file-d5-pdf-2").count()) === 1 && (await t("cu-file-d5-pdf-3").count()) === 0 && (await t("cu-file-pdf").count()) === 0, "panel unduh berisi dua jilid 読解 N5 saja");
  await c.close();
}

async function reader(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(`${PAGE}#d5-1`);
  await ready(p, "d5-1");
  await p.waitForTimeout(500);
  await wide("buku");
  const fit = await p.evaluate(() => { const h = document.querySelector("[data-testid=cu-pages]"); const l = h.shadowRoot.querySelector(".lbr").getBoundingClientRect(); const b = h.getBoundingClientRect(); return l.width > 200 && l.left >= b.left - 1 && l.right <= b.right + 1; });
  ok(fit, `${W} halaman buku muat di lebarnya`);
  await shot("buku");
  await t("cu-main").click();
  const lit = await p.waitForFunction(() => document.querySelector("[data-testid=cu-pages]").shadowRoot.querySelector(".ut .t.on"), null, { timeout: 8000 }).then(() => true, () => false);
  ok(lit && (await sounding(p)), `${W} bacaan utama berbunyi dan kalimatnya menyala`);
  await shot("bacaan-utama");
  await t("cu-main").click();
  await p.locator(".t[data-a]").first().click();
  ok(await sounding(p), `${W} satu kalimat berbunyi`);
  await t("cu-next").click();
  await ready(p, "d5-2");
  await p.goBack();
  await ready(p, "d5-1");
  for (const id of SPOTS) {
    await p.evaluate((x) => { location.hash = x; }, id);
    await ready(p, id);
    await p.waitForTimeout(200);
    await wide(id);
  }
  ok((await t("cu-main").count()) === 0 || (await t("cu-main").isHidden()), `${W} bagian tanpa suara tidak punya tombol putar`);
  await p.evaluate(() => { location.hash = "dokkai-n5"; });
  await t("cu-resume").waitFor();
  ok(true, `${W} tombol lanjutkan ada`);
  await c.close();
}

async function classroom(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(`${CLASS}?view=class&tab=class&level=5`);
  await t("class-shell").waitFor();
  await t("book-lesson").waitFor();
  await p.waitForTimeout(500);
  ok((await t("book-lesson").getAttribute("data-section")) === "d5-1", `${W} kelas N5 mulai dari pertemuan 1 di buku`);
  ok((await t("reading-book-goal").innerText()).length > 20 && (await t("reading-line").count()) > 3, `${W} tujuan dan bacaan utama tampil`);
  await t("book-lesson-play").click();
  ok(await sounding(p), `${W} suara buku di kelas`);
  await t("book-lesson-play").click();
  await wide("kelas");
  await shot("kelas-materi");
  if (W > 1000) {
    const weeks = await p.locator("[data-testid^=reading-book-week-]:not([data-testid$=-toggle])").count();
    ok(weeks === WEEKS, `roadmap menurut ${WEEKS} minggu di buku (${weeks})`);
  }
  // Pertemuan gerbang: tanpa bacaan utama, hanya soal.
  await p.goto(`${CLASS}?view=class&tab=class&level=5&lesson=d5-${GATES[0]}`);
  await t("book-lesson").waitFor();
  ok((await t("book-lesson").getAttribute("data-section")) === `d5-${GATES[0]}` && (await t("reading-line").count()) === 0, `${W} gerbang ${GATES[0]} tanpa bacaan utama`);
  await wide("gerbang");
  // Tab Latihan: soal buku pertemuan ini, dengan bacaannya sendiri.
  await p.goto(`${CLASS}?view=class&tab=class&level=5&lesson=d5-1`);
  await t("reading-book-practice").click();
  const lead = await t("practice-lead").innerText();
  await t("practice-start").click();
  await t("practice-run").waitFor();
  const total = await t("practice-position").innerText();
  const passage = await t("practice-passage").first().innerText();
  ok(parseInt(lead, 10) >= 15 && passage.length > 20, `${W} soal buku dengan bacaannya (${lead.slice(0, 80)}, ${total})`);
  await t("practice-option").first().click();
  await t("practice-why").waitFor();
  ok((await t("practice-why").innerText()).includes("Bukti"), `${W} pembahasan dari buku`);
  await wide("latihan");
  await shot("kelas-latihan");
  await c.close();
}

async function guest() {
  const { c, p, t } = await open(390, null);
  await p.goto(`${PAGE}#d5-7`);
  await p.locator('[data-testid=cu-book][data-section="d5-7"]').waitFor();
  ok((await p.locator("[data-testid=cu-pages]").count()) === 0, "tamu melihat judul pertemuan, bukan isi buku");
  ok((await t("cu-locked").count()) > 0 || (await p.getByRole("link", { name: /Masuk|Daftar/ }).count()) > 0, "tamu diarahkan masuk");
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
}
await browser.close();
console.log(failed ? `GAGAL ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
