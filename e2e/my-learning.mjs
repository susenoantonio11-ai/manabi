// My Learning (docs/136): rapor di paling atas, absensi, sertifikat, tautan publik, dan cetak PDF. Komputer, ponsel 390 dan 360, tiga bahasa.
// Siapkan dulu: cd backend && python -m scripts.e2e_my_learning, dan akun admin lokal (E2E_EMAIL, E2E_PASSWORD). BASE_URL dan OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { messy as findMessy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const API = `${B}/api/v1`;
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const PASSWORD = "DemoPass123!";
const browser = await chromium.launch();

async function open(W, lang, who) {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", timezoneId: "Asia/Jakarta", reducedMotion: "reduce", hasTouch: W < 700, acceptDownloads: true });
  c.setDefaultTimeout(15000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } }, lang);
  if (who) {
    const r = who.includes("@") ? await c.request.post(`${API}/auth/login`, { data: { email: who, password: process.env.E2E_PASSWORD || PASSWORD } })
      : await c.request.post(`${API}/student-portal/login`, { data: { student_id: who, password: PASSWORD } });
    ok(r.ok(), `masuk ${who}`);
  }
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 200)}`));
  const shot = async (n, full = true) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png`, fullPage: full }); };
  const tidy = async (n, root = ".ml") => { await p.waitForTimeout(350); const m = await p.evaluate(findMessy, root); ok(!m.length, `${n} ${W} ${lang}: rapi ${m.join(" | ")}`); await shot(n); };
  return { c, p, t: (x) => p.getByTestId(x), tidy, shot };
}
/** Isi kertas tidak boleh keluar dari lembarnya. */
const spill = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].flatMap((sheet) => { const a = sheet.getBoundingClientRect(); return [...sheet.querySelectorAll("*")].filter((e) => { const b = e.getBoundingClientRect(); return !e.closest("svg") && e.textContent.trim() && b.width && (b.right > a.right + 1 || b.bottom > a.bottom + 1 || b.left < a.left - 1); }).map((e) => e.className || e.tagName).slice(0, 3); }), sel);
const pdfPages = async (p, click) => {
  await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await click(); await p.waitForFunction(() => window.__printed > 0);
  const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
  return { n: (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length, pdf };
};

async function student(W, lang) {
  const { c, p, t, tidy, shot } = await open(W, lang, "MNB-TEST-0001");
  await p.goto(`${B}/my-learning`); await t("report-open").waitFor(); await p.waitForTimeout(500);
  ok(!(await t("report-body").count()), `${W} ${lang}: rapor tertutup sebelum diklik`); await tidy("tertutup");
  const top = await p.evaluate(() => { const y = (id) => document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().top; return ["report-panel", "att-panel", "today", "notebook", "programs", "skills", "misses", "stamps", "road", "shelf"].map(y); });
  ok(top.every((y, i) => !i || y > top[i - 1]), `${W} ${lang}: rapor paling atas, lalu absensi`);
  await t("report-open").click(); await t("report-front").waitFor(); await p.waitForTimeout(400); await tidy("halaman"); ok(!(await spill(p, "[data-testid=report-panel] .mlp")).length, `${W} ${lang}: isi rapor di dalam kertas`);
  await t("report-back").click(); await p.waitForTimeout(300); ok(!(await spill(p, "[data-testid=report-panel] .mlp")).length, `${W} ${lang}: halaman belakang di dalam kertas`); await shot("belakang", false);
  await t("att-open").click(); await t("att-table").waitFor(); await tidy("absensi");
  if (W < 700) { await t("report-zoom").click(); await t("paper-zoom").waitFor(); await p.waitForTimeout(400); await shot("perbesar", false); await t("paper-zoom-close").click(); }
  await p.getByTestId("program-jlpt").getByTestId("cert-view").click(); await p.waitForTimeout(500); ok(!(await spill(p, "[data-testid=paper-zoom] .mlp")).length, `${W} ${lang}: sertifikat kosong di dalam kertas`); await shot("sertifikat-kosong", false);
  await c.close();
}

async function flow() {
  const { c, p, t, shot } = await open(1440, "id", "MNB-TEST-0001");
  await p.goto(`${B}/my-learning#rapor`); await t("report-front").waitFor(); ok(true, "tautan #rapor langsung membuka rapor");
  await t("report-open").click(); ok(!(await t("report-body").count()), "panel rapor bisa ditutup lagi");
  const back = await p.evaluate(() => { document.documentElement.classList.add("dark"); const c = getComputedStyle(document.querySelector(".ml .mcl-back")).backgroundColor; document.documentElement.classList.remove("dark"); return c; });
  ok(back === "rgb(255, 255, 255)", `tombol Kembali tetap putih di mode gelap (${back})`);
  await p.locator('.ml-nav a[href="#rapor"]').click(); await t("report-front").waitFor(); ok(true, "menu Rapor membuka panelnya");
  // Absensi: hari, jam mulai, jam selesai
  ok(!(await t("att-db").isVisible().catch(() => false)), "database absensi tertutup sebelum diklik");
  await t("att-open").click(); await t("att-table").waitFor();
  const row = await t("att-table").locator("tbody tr").first().innerText();
  ok(/\d{2}\.\d{2}/.test(row) && /Sen|Sel|Rab|Kam|Jum|Sab|Min/.test(row), `baris absensi berisi hari dan jam: ${row.replace(/\s+/g, " ").slice(0, 90)}`);
  await t("att-absent").click(); await p.waitForTimeout(200);
  const away = await t("att-table").locator("tbody tr").allInnerTexts(); ok(away.every((x) => /Tidak hadir/.test(x)), `saringan tidak hadir: ${away.length} baris`);
  await t("att-all").click();
  const [file] = await Promise.all([p.waitForEvent("download"), t("att-csv").click()]);
  const csv = readFileSync(await file.path(), "utf8"); ok(csv.startsWith("\ufeff") && csv.split("\n").length > 10, `CSV absensi ${csv.split("\n").length} baris: ${csv.split("\n")[0].trim()}`);
  // Rapor
  for (const l of ["en", "ja", "id"]) { await t(`report-lang-${l}`).click(); await p.waitForTimeout(250); ok(!(await spill(p, "[data-testid=report-panel] .mlp")).length, `rapor bahasa ${l} muat di kertas`); await shot(`rapor-${l}`, false); }
  const months = await t("report-month").locator("option").count(); ok(months >= 2, `${months} bulan bisa dipilih`);
  await t("report-month").selectOption({ index: 1 }); await p.waitForTimeout(900); ok(/November/.test(await p.getByTestId("report-panel").innerText()), "rapor bulan November");
  await t("report-month").selectOption({ index: 0 }); await p.waitForTimeout(600);
  const r = await pdfPages(p, () => t("report-pdf").click()); ok(r.n === 2, `PDF rapor ${r.n} halaman`);
  if (OUT) (await import("node:fs")).writeFileSync(`${OUT}/rapor.pdf`, r.pdf);
  // Tautan rapor: tamu bisa membuka, lalu dimatikan
  await p.reload(); await t("report-share").click(); await t("report-link").waitFor();
  const code = await p.evaluate(async () => (await (await fetch("/api/v1/my-learning")).json()).share.code);
  const g = await open(390, "id"); await g.p.goto(`${B}/rapor/${code}`); await g.t("public-paper").waitFor(); await g.tidy("rapor-tamu", "main"); ok(!(await spill(g.p, ".mlp")).length, "rapor tamu muat di kertas");
  await t("report-unshare").click(); await t("report-share").waitFor();
  await g.p.reload(); await g.p.waitForTimeout(1500); ok((await g.t("public-paper").getAttribute("data-state")) === "none", "tautan yang dimatikan tidak bisa dibuka"); await g.shot("rapor-mati", false);
  // Sertifikat
  const card = p.getByTestId("program-kanji"), paper = card.getByTestId("cert-view");
  ok((await paper.getAttribute("data-filled")) === "false" && !/ブディ|Budi/.test(await paper.innerText()), "sertifikat kosong sebelum program selesai");
  await card.getByTestId("cert-kana").fill("Budi"); await card.getByTestId("cert-issue").click(); await p.waitForTimeout(500); ok(await card.getByTestId("cert-form").isVisible(), "nama bukan katakana ditolak");
  await card.getByTestId("cert-kana").fill("ブディ・サントソ"); await card.getByTestId("cert-issue").click(); await card.getByTestId("cert-pdf").waitFor(); ok(/ブディ/.test(await paper.innerText()), "sertifikat terisi setelah program selesai");
  await p.waitForTimeout(500); await shot("sertifikat-terbit");
  const s = await pdfPages(p, () => card.getByTestId("cert-pdf").click()); ok(s.n === 1, `PDF sertifikat ${s.n} halaman`);
  if (OUT) (await import("node:fs")).writeFileSync(`${OUT}/sertifikat.pdf`, s.pdf);
  const cert = await p.evaluate(async () => (await (await fetch("/api/v1/my-learning")).json()).programs.find((x) => x.certificate).certificate.code);
  await g.p.goto(`${B}/sertifikat/${cert}`); await g.t("public-paper").waitFor(); await g.tidy("sertifikat-tamu", "main");
  await p.goto(`${B}/sertifikat/${cert}`); await t("public-paper").waitFor(); await p.waitForTimeout(600); ok((await p.locator(".mlp").count()) === 1 && !(await spill(p, ".mlp")).length, "sertifikat satu lembar dan muat di kertas"); await shot("sertifikat-publik");
  ok((await p.request.get(`${API}/my-learning/students`)).status() === 403, "siswa tidak bisa membuka absensi siswa lain");
  // Hadir tercatat saat membuka kelas
  const seen = p.waitForResponse((x) => x.url().includes("/my-learning/presence"), { timeout: 15000 }).then((x) => x.status(), () => 0);
  await p.goto(`${B}/kanji/learn`); ok((await seen) === 204, "membuka kelas mencatat jam hadir");
  await g.c.close(); await c.close();
}

async function fresh() {
  const { c, p, t, tidy } = await open(360, "id", "MNB-TEST-0002");
  await p.goto(`${B}/my-learning`); await t("report-open").click(); await t("report-front").waitFor(); await tidy("siswa-baru"); await t("att-open").click(); await t("att-db").waitFor(); await tidy("absensi-kosong"); await c.close();
}
async function admin() {
  const { c, p, t, tidy } = await open(1440, "id", process.env.E2E_EMAIL || "demo@example.com");
  await p.goto(`${B}/my-learning`); await t("att-open").click(); await t("att-student").waitFor();
  await t("att-student").selectOption("MNB-TEST-0001"); await t("att-table").waitFor(); ok(/Budi Santoso/.test(await t("att-db").innerText()), "guru membuka absensi Budi"); await tidy("absensi-guru"); await c.close();
}
await flow();
await Promise.all([student(1440, "id"), student(390, "ja"), student(360, "id"), student(820, "en"), fresh(), admin()]);
await browser.close();
console.log(failed ? `${failed} gagal` : "Semua lolos"); process.exit(failed ? 1 : 0);
