// Isi buku kurikulum di Smart Classroom Introduce to Japanese (docs/142): roadmap 101 pelajaran, papan, Materi, dan Latihan tiap hari, suara, progres lama.
// Siapkan: cd backend && python -m scripts.e2e_my_learning, akun admin lokal (E2E_EMAIL, E2E_PASSWORD), paket buku (BOOK=buku.zip).
// Isi buku berhak cipta dan tidak ada di repo. Tanpa BOOK hanya keadaan "belum tersedia" yang diuji. OUT = folder gambar, WIDTHS opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const CLASS = `${B}/course/introduce-to-japanese/class`;
const { OUT = "", BOOK = "" } = process.env;
const WIDTHS = (process.env.WIDTHS || "1440,390,360").split(",").map(Number);
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ADMIN = process.env.E2E_EMAIL || "admin-e2e@example.com";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

async function open(W, who, { lang = "id", old = null } = {}) {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", hasTouch: W < 700, extraHTTPHeaders: { origin: B } });
  c.setDefaultTimeout(12000);
  const r = who.includes("@") ? await c.request.post(`${B}/api/v1/auth/login`, { data: { email: who, password: PASSWORD } }) : await c.request.post(`${B}/api/v1/student-portal/login`, { data: { student_id: who, password: PASSWORD } });
  if (!r.ok()) throw new Error(`gagal masuk ${who}: ${r.status()}`);
  const uid = (await (await c.request.get(`${B}/api/v1/users/me`)).json()).id;
  await c.addInitScript(([l, key, p]) => { try { localStorage.setItem("manabi.locale", l); if (p && !localStorage.getItem(key)) localStorage.setItem(key, p); } catch { /* halaman kosong */ } }, [lang, `manabi.intro.progress.${uid}`, old && JSON.stringify(old)]);
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 300)}`));
  const shot = async (n, full = false) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}.png`, fullPage: full }); };
  const tidy = async (name, root) => { const m = await p.evaluate(messy, root); ok(!m.length, `${W} ${name}: rapi ${m.join(" | ")}`); };
  return { c, p, t: (x) => p.getByTestId(x), shot, tidy };
}
const lesson = async (p, id, more = "tab=board") => { await p.goto(`${CLASS}?view=class&${more}&lesson=${id}`); await p.waitForSelector("[data-testid=class-shell]"); if (more.includes("board")) await p.getByTestId("board-step-form").click(); };
/** Suara diputar sampai selesai, tanpa pesan gagal. */
const plays = async (p, name, press) => {
  await press();
  const heard = await p.waitForSelector('[data-playing="true"]', { timeout: 6000 }).then(() => true, () => false);
  await p.waitForFunction(() => !document.querySelector('[data-playing="true"]'), null, { timeout: 9000 }).catch(() => ok(false, `${name}: suara tidak berhenti`));
  ok(heard && !(await p.locator(".im-failed").count()), `${name}: terdengar`);
};

async function withoutBook() {
  const { c, p, t, shot } = await open(1440, ADMIN);
  await p.route("**/api/v1/site/curriculum?*", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...(await res.json()), lessons: false } }); });
  await lesson(p, "hari-16");
  await t("pack-missing").first().waitFor();
  ok((await t("pack-missing").first().innerText()).includes("Kurikulum"), "tanpa isi kelas: akun official diberi jalan ke halaman Kurikulum");
  await shot("belum-ada");
  await lesson(p, "h3");
  await t("intro-live-board").waitFor();
  ok((await t("intro-step-talk").count()) === 0 && (await t("intro-step-words").count()) === 1, "tanpa isi kelas: pertemuan huruf tetap jalan");
  await c.close();
}

async function progress() {
  const old = { done: ["h1", "h2", "h3"], review: ["h10"], bookmark: ["h2"], doneAt: { h1: 1, h2: 2, h3: 3 }, quiz: { h1: { score: 3, total: 4, at: 5 } }, letters: {} };
  const { c, p, t } = await open(1440, "MNB-TEST-0001", { old });
  await p.goto(CLASS);
  await p.waitForURL(/view=class/);
  await t("board-heading").waitFor();
  const seen = await p.locator("[data-testid^=roadmap-lesson-]", { has: p.locator("svg.lucide-circle-check") }).count();
  ok(seen === 4, `progres lama: tiga pertemuan lama menjadi empat pertemuan selesai (${seen})`);
  const goal = await t("board-heading").innerText();
  ok(/な/.test(goal), `ruangnya terbuka di pelajaran sesudah yang terakhir selesai (${goal})`);
  await c.close();
}

async function letters(W) {
  const { c, p, t, shot, tidy } = await open(W, "MNB-TEST-0001");
  await lesson(p, "h3");
  await t("intro-step-talk").waitFor();
  await tidy("papan huruf", "[data-testid=intro-live-board]");
  await t("intro-step-words").click();
  await plays(p, `${W} kata buku`, () => t("intro-word").first().click());
  await t("intro-step-talk").click();
  await plays(p, `${W} percakapan huruf`, () => t("day-line").first().click());
  await shot("huruf-percakapan");
  await t("virtual-tab-materials").click();
  await t("letter-notes").waitFor();
  await tidy("materi huruf", "[data-testid=letter-notes]");
  await shot("huruf-materi", true);
  await t("virtual-tab-practice").click();
  await t("intro-drill-care").click();
  await t("practice-count-all").click();
  await t("practice-start").click();
  for (let i = 0; i < 40; i++) {
    if (await t("intro-find").count()) break;
    if (await t("practice-option").count()) await t("practice-option").first().click();
    await t("practice-next").click();
  }
  await t("intro-find").waitFor();
  const target = (await t("practice-stem").innerText()).trim();
  for (const b of await t("intro-find-letter").all()) if ((await b.innerText()).trim() === target) await b.click();
  ok(await t("practice-why").count(), `${W} cari huruf ${target}: selesai dinilai`);
  await tidy("cari huruf", "[data-testid=material-practice]");
  await shot("cari-huruf");
  await c.close();
}

/** Mengerjakan satu jenis latihan sampai tiap bentuknya terlihat. */
async function drill(W, id, forms, ctx) {
  const { p, t, shot, tidy } = ctx;
  await t(`day-drill-${id}`).click();
  await t("practice-count-all").click();
  await t("practice-start").click();
  const seen = new Set();
  const total = await t("practice-number").count();
  for (let i = 0; i < total && seen.size < forms.length; i++) {
    const kind = (await t("practice-number").nth(i).evaluate(() => document.querySelector(".mpr-ask")?.textContent)) ?? "";
    const arranged = await t("day-arrange").count();
    const card = await t("practice-card").count();
    const key = card ? "kartu" : arranged ? `susun:${kind}` : kind;
    if (!seen.has(key)) {
      seen.add(key);
      await tidy(`${id} "${key}"`, "[data-testid=material-practice]");
      if (id === "choukai" && !arranged) {
        const first = t("practice-option").first();
        ok(/[ぁ-ヿ一-龯]/.test(await first.innerText()) && (await first.locator("small").count()) === 1, `${W} choukai: pilihannya tulisan Jepang dengan arti kecil`);
      }
      await shot(`${id}-${seen.size}`);
    }
    if (card) { await t("practice-card").click(); await t("practice-remembered").click(); if (seen.size) break; continue; }
    if (arranged) while (!(await t("practice-why").count())) await t("day-tile").and(p.locator(":enabled")).first().click();
    else await t("practice-option").first().click();
    if (seen.size && i < 2) await tidy(`${id} pembahasan`, "[data-testid=material-practice]");
    if (i === 0) await shot(`${id}-pembahasan`);
    await t("practice-next").click();
  }
  ok(seen.size >= forms.length, `${W} ${id}: ${[...seen].join(", ")}`);
  await t("practice-end").click().catch(() => undefined);
  await t("practice-fresh").click().catch(() => undefined);
}

async function day(W) {
  const ctx = await open(W, "MNB-TEST-0001");
  const { c, p, t, shot, tidy } = ctx;
  await lesson(p, "hari-16");
  await t("day-live-board").waitFor();
  for (const s of ["kanji", "words", "talk", "patterns", "read", "listen"]) {
    await t(`day-step-${s}`).click();
    await p.waitForTimeout(250);
    await tidy(`papan ${s}`, "[data-testid=day-live-board]");
    await shot(`papan-${s}`);
    if (s === "talk") await plays(p, `${W} percakapan`, () => t("day-line").first().click());
    if (s === "listen") { await t("day-listen").click(); await p.waitForTimeout(500); ok(!(await p.locator(".im-failed").count()), `${W} choukai di papan terdengar`); await t("day-script").click(); ok((await t("day-line").count()) === 2, `${W} naskah choukai`); }
  }
  for (const s of ["goal", "scene", "try", "close"]) if (await t(`board-step-${s}`).count()) { await t(`board-step-${s}`).click(); await p.waitForTimeout(200); await shot(`langkah-${s}`); }
  await t("virtual-tab-materials").click();
  await t("day-material").waitFor();
  await tidy("materi", "[data-testid=day-material]");
  await shot("materi", true);
  await t("virtual-tab-practice").click();
  await drill(W, "words", ["meaning", "word", "reading"], ctx);
  await drill(W, "choukai", ["heard", "dialog"], ctx);
  await drill(W, "read", ["content"], ctx);
  await drill(W, "talk", ["next", "meaning"], ctx);
  await drill(W, "cards", ["kartu"], ctx);
  await lesson(p, "hari-17", "tab=practice"); // hari pertama dengan kalimat yang cukup panjang untuk disusun
  await drill(W, "pattern", ["fill", "order"], ctx);
  await c.close();
}

/** Semua hari terbuka, semua jenis latihannya punya soal atau alasan. */
async function everyDay() {
  const { c, p, t } = await open(1440, "MNB-TEST-0001");
  await lesson(p, "hari-1");
  await t("day-live-board").waitFor();
  ok((await p.locator("[data-testid^=roadmap-module-]").count()) === 5, "roadmap lima modul");
  let rows = 0;
  for (const m of await p.locator("[data-testid^=roadmap-module-]").all()) { if ((await m.getAttribute("aria-expanded")) !== "true") await m.click(); }
  rows = await p.locator("[data-testid^=roadmap-lesson-]").count();
  ok(rows === 101, `roadmap ${rows} pelajaran`);
  const bad = [];
  for (let n = 1; n <= 65; n++) {
    await p.locator(`[data-testid=roadmap-lesson-hari-${n}]`).click();
    await p.waitForURL(new RegExp(`lesson=hari-${n}(&|$)`));
    const ready = await p.locator('[data-testid=day-live-board]').waitFor({ timeout: 4000 }).then(() => true, () => false);
    const heading = await p.locator("[data-testid=day-line], [data-testid=day-kanji]").first().innerText().catch(() => "");
    if (!ready || !/[ぁ-ヿ一-龯]/.test(heading) || (await p.evaluate(() => /[{}]/.test(document.querySelector("[data-testid=day-live-board]").textContent)))) bad.push(n);
  }
  ok(!bad.length, `65 hari terbuka di papan ${bad}`);
  await c.close();
}

try {
  if (BOOK) {
    const { c } = await open(1440, ADMIN);
    const r = await c.request.post(`${B}/api/v1/admin/curriculum/upload`, { timeout: 120000, multipart: { file: { name: "buku.zip", mimeType: "application/zip", buffer: readFileSync(BOOK) } } });
    ok(r.status() === 201, `paket buku diunggah ${r.status()}`);
    await c.close();
  }
  await withoutBook();
  await progress();
  if (BOOK) await Promise.all([everyDay(), ...WIDTHS.map(async (W) => { await letters(W); await day(W); })]);
} finally {
  await browser.close();
}
console.log(failed ? `${failed} gagal` : "Semua lulus");
process.exit(failed ? 1 : 0);
