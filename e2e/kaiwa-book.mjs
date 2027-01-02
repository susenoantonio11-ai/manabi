// Buku 会話 N5 di Daily Conversation Class (docs/248): alamat QR, penjelasan, halaman buku bersuara, adegan percakapan, main peran, dan kelas bicara 話す di layar Materi, soal mendengar di tab Latihan.
// Siapkan: cd backend && python -m scripts.e2e_my_learning, akun admin lokal (E2E_EMAIL, E2E_PASSWORD), dan paket buku (BOOK=buku-kaiwa-n5.zip).
// Isi buku berhak cipta dan tidak ada di repo. Tanpa BOOK hanya penjelasan dan keadaan belum tersedia yang diuji. OUT, WIDTHS, BASE_URL opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = `${B}/about/kurikulum`;
const CLASS = `${B}/practice/choukai/learning/class`;
const { OUT = "", BOOK = "" } = process.env;
const WIDTHS = (process.env.WIDTHS || "1440,390,360").split(",").map(Number);
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ADMIN = process.env.E2E_EMAIL || "admin-e2e@example.com";
const STUDENT = "MNB-TEST-0001";
const OUTLINE = JSON.parse(readFileSync(new URL("../frontend/src/components/about/curriculum-w5-outline.json", import.meta.url)));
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

const ROOM = (tab) => `${CLASS}?view=class&tab=${tab}&book=w5-1`;

async function overview(W, lang) {
  const { c, p, t, shot, tidy, wide } = await open(W, null, lang);
  await p.goto(`${PAGE}#kaiwa-n5`);
  await p.locator(".cu-week").first().waitFor();
  ok((await p.locator(".cu-week li a").count()) === OUTLINE.lessons.length, `${W} ${lang}: hanya pertemuan yang sudah siap`);
  ok(await p.locator(".cu-cover").evaluate((x) => x.complete && x.naturalWidth > 0), `${W} ${lang}: sampul tampil`);
  ok((await t("cu-books").getByRole("link", { name: /会話 N5/ }).count()) === 1, `${W} ${lang}: buku ada di daftar buku`);
  await wide(`penjelasan ${lang}`);
  await tidy(`penjelasan ${lang}`, "[data-testid=curriculum]");
  await shot("penjelasan", true);
  if (W < 700) {
    await p.evaluate(() => { location.hash = "w5-1"; });
    await p.locator('[data-testid=cu-book][data-section="w5-1"]').waitFor();
    ok((await p.locator("[data-testid=cu-pages]").count()) === 0, "alamat QR dikenali tanpa login, isinya tidak tampil untuk tamu");
  }
  await c.close();
}

async function empty(W) {
  const { c, p, t, wide, shot } = await open(W, STUDENT);
  await p.goto(ROOM("board"));
  await t("board-step-form").click();
  await t("kaiwa-book-none").waitFor();
  ok((await t("conversation-stage").count()) === 0, `${W} tanpa paket: ditulis belum diunggah`);
  await wide("kelas kosong");
  await shot("kelas-kosong");
  await c.close();
}

async function upload() {
  const { c, p, t } = await open(1440, ADMIN);
  await p.goto(`${PAGE}#kaiwa-n5`);
  const version = async () => (await (await c.request.get(`${B}/api/v1/site/curriculum?book=kaiwa-n5`)).json()).version;
  const old = await version();
  await t("cu-upload").setInputFiles(BOOK);
  let done = false;
  for (let i = 0; i < 85 && !done; i++) { await p.waitForTimeout(2000); const now = await version(); done = !!now && now !== old; }
  ok(done, `paket diunggah ${done ? "" : await p.locator(".cu-error").allInnerTexts()}`);
  await c.close();
}

async function reader(W) {
  const { c, p, shot, wide } = await open(W, STUDENT);
  await p.goto(`${PAGE}#w5-1`);
  await ready(p, "w5-1");
  await p.waitForTimeout(500);
  await wide("buku");
  await shot("buku");
  const host = p.locator("[data-testid=cu-pages]");
  await host.locator("[data-a]").first().click();
  ok(await sounding(p), `${W} kalimat buku berbunyi`);
  // Main peran: giliran siswa menyala tanpa suara
  const turn = await host.evaluate((h) => h.shadowRoot.querySelector('[data-seq*="-1:"]')?.dataset.seq ?? "");
  ok(/(^|,)-1:k\d+/.test(turn), `${W} tombol main peran ada di buku`);
  await host.locator("[data-k] [data-o]").first().click();
  ok((await host.locator("[data-k].sdh .bnr").count()) === 1, `${W} soal di buku bisa dijawab`);
  await c.close();
}

async function classroom(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(ROOM("board"));
  await t("board-step-form").waitFor();
  await p.waitForTimeout(600);
  await shot("tujuan");
  await t("board-step-form").click();
  await t("conversation-stage").waitFor();
  await p.waitForTimeout(700);
  await wide("adegan");
  await shot("adegan");
  const inside = () => p.evaluate(() => { const a = document.querySelector("[data-testid=stage-scene]").getBoundingClientRect(); const b = document.querySelector("[data-testid=stage-line]").getBoundingClientRect(); const h = document.querySelector(`.kws .orang .kpl`); return !!h && b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom < a.bottom; });
  const colour = await p.evaluate(() => getComputedStyle(document.querySelector(".scr-framed:has(.kws)")).filter);
  ok(colour === "none", `${W} warna gambar tidak dibalik (${colour})`);
  for (let s = 1; s <= 4; s++) {
    await t(`stage-scene-${s}`).click();
    const total = Number(/(\d+)\D*$/.exec(await t("stage-meaning").locator("small").innerText())[1]);
    let good = await inside();
    for (let i = 1; i < total; i++) { await t("stage-next").click(); good = (await inside()) && good; }
    ok(good && total > 5, `${W} percakapan ${s}: ${total} balon berada di dalam gambarnya`);
    await shot(`adegan-${s}`);
  }
  await t("stage-scene-1").click();
  await t("stage-play").click();
  const moved = await p.waitForFunction(() => document.querySelector("[data-testid=stage-scene]").dataset.speaking, null, { timeout: 15000 }).then(() => true, () => false);
  ok(moved, `${W} percakapan berbunyi dan mulutnya bergerak`);
  ok(await p.waitForFunction(() => Number(document.querySelector("[data-testid=conversation-stage]").dataset.line) >= 2, null, { timeout: 20000 }).then(() => true, () => false), `${W} kalimatnya berganti sendiri`);
  await t("stage-role-andi").click();
  await t("stage-turn").waitFor({ timeout: 15000 });
  ok((await t("stage-line").getAttribute("class")).includes("is-mine"), `${W} giliran siswa tampil dengan batang waktu`);
  await shot("giliran");
  await t("stage-play").click();
  ok((await t("conversation-stage").getAttribute("data-playing")) === "false", `${W} bisa dijeda`);
  if (W > 1000) ok((await t("kaiwa-row-w5-1").count()) === 1, "pertemuan buku ada di roadmap");

  // 話す wajib ada di setiap pertemuan (docs/249). Paket yang belum membawa kelas bicaranya ditulis apa adanya.
  await t("book-view-speak").click();
  await p.waitForFunction(() => document.querySelector("[data-testid=choukai-speak], [data-testid=book-speak-none]:not(:empty)"));
  await p.waitForTimeout(300);
  if (await t("choukai-speak").count()) {
    await p.evaluate(() => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__said = this; return play.call(this); }; });
    await shot("bicara-awal");
    await t("speak-enter-tap").click();
    const said = await p.waitForFunction(() => window.__said && !window.__said.paused && window.__said.currentTime > 0, null, { timeout: 15000 }).then(() => true, () => false);
    ok(said, `${W} kelas bicara: rekaman bukunya berbunyi`);
    await t("speak-option-1").waitFor({ timeout: 30000 });
    ok((await p.locator("[data-testid^=speak-option-] > span").count()) === 2, `${W} kelas bicara: dua saran dengan kalimat Jepangnya terlihat`);
    ok(await p.evaluate(() => window.__said.paused), `${W} kelas bicara: suaranya berhenti di akhir ucapannya`);
    await wide("kelas bicara");
    await shot("bicara-giliran");
    await t("speak-option-0").click();
    ok(await p.waitForFunction(() => /^[sa]\d/.test(document.querySelector("[data-testid=choukai-speak]").dataset.at), null, { timeout: 8000 }).then(() => true, () => false), `${W} kelas bicara: percakapannya berlanjut sesudah dijawab`);
  } else {
    ok((await t("book-speak-none").innerText()).length > 20, `${W} paket tanpa kelas bicara: ditulis belum ada`);
    await shot("bicara-belum-ada");
  }
  await t("book-view-talk").click();
  await t("conversation-stage").waitFor();

  await p.goto(ROOM("class"));
  await t("book-lesson").waitFor();
  await p.waitForTimeout(400);
  await wide("halaman buku");
  await shot("kelas-buku");

  await p.goto(ROOM("practice"));
  await t("practice-lead").waitFor();
  const lead = await t("practice-lead").innerText();
  await shot("latihan-awal");
  await t("practice-start").click();
  await t("practice-run").waitFor();
  await p.evaluate(() => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__clip = this; return play.call(this); }; });
  await t("practice-play").click();
  const heard = await p.waitForFunction(() => window.__clip && !window.__clip.paused && window.__clip.currentTime > 0, null, { timeout: 8000 }).then(() => true, () => false);
  ok(heard && /12/.test(lead), `${W} soal mendengar berbunyi (${lead.slice(0, 60)})`);
  ok((await t("kaiwa-script").count()) === 0, `${W} naskah belum tampil sebelum dijawab`);
  await wide("latihan");
  await shot("latihan-soal");
  await t("practice-option").first().click();
  await t("practice-why").waitFor();
  ok((await t("kaiwa-script").count()) === 1, `${W} naskah tampil sesudah dijawab`);
  await shot("latihan-dijawab", true);
  await c.close();
}

async function links(W) {
  const { c, p, t } = await open(W, STUDENT);
  await p.goto(`${CLASS}?view=class&tab=board&talk=store`);
  await t("class-shell").waitFor();
  await t("kaiwa-row-w5-1").click();
  await p.waitForURL(/book=w5-1/);
  await t("board-step-form").click();
  await t("conversation-stage").waitFor();
  ok(true, "roadmap kelas percakapan N5 membuka pertemuan bukunya");
  await c.close();
}

async function guest() {
  const { c, p, t, shot } = await open(390, null);
  await p.goto(ROOM("board"));
  await t("guest-lock").waitFor();
  ok((await t("conversation-stage").count()) === 0, "tamu melihat ajakan mendaftar, bukan isi buku");
  await shot("tamu");
  await c.close();
}

for (const W of WIDTHS) await overview(W, "id");
await overview(1440, "en");
await overview(360, "ja");
if (BOOK) {
  await upload();
  await guest();
  await links(1440);
  for (const W of WIDTHS) { await reader(W); await classroom(W); }
} else for (const W of WIDTHS) await empty(W);
await browser.close();
console.log(failed ? `GAGAL ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
