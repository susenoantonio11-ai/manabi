// My Learning (docs/136, docs/187): pengingat ujian, jalan pintas, catatan, absensi, panel sertifikat, dan pemeriksaan sertifikat. Komputer, ponsel 390 dan 360, tiga bahasa.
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
  p.on("pageerror", (e) => ok(false, `kesalahan halaman ${W} ${lang} ${who} ${p.url()}: ${String(e).slice(0, 200)}`));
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

const SOON = { id: "Belum tersedia", en: "Not available yet", ja: "まだ利用できません" };
async function student(W, lang) {
  const { c, p, t, tidy } = await open(W, lang, "MNB-TEST-0001");
  await p.goto(`${B}/my-learning`); await t("ml-exam-text").waitFor(); await t("ml-note").first().waitFor(); await tidy("halaman");
  const y = await p.evaluate(() => [".ml-exam", ".mcl-crumbs", ".ml-title", ".ml-go", "#program", "#catatan", "#kemampuan", "#absensi"].map((q) => document.querySelector(q).getBoundingClientRect().top));
  ok(y.every((v, i) => !i || v > y[i - 1]), `${W} ${lang}: pengingat ujian paling atas, lalu urutan yang disetujui`);
  if (W > 1000) ok((await p.locator(".ml-exam").boundingBox()).height <= 44, `${W} ${lang}: pengingat ujian satu baris kecil`);
  ok((await t("ml-cert").innerText()).includes(SOON[lang]) && !(await t("ml-cert").locator("a, button").count()), `${W} ${lang}: sertifikat hanya panel, belum tersedia`);
  ok(!/rapor|study report|成績表/i.test(await p.locator(".ml").innerText()) && !(await p.locator(".mlp").count()), `${W} ${lang}: tanpa rapor`);
  await t("att-open").click(); await t("att-table").waitFor(); await tidy("absensi");
  await t("ml-note").first().click(); await t("notebook-page").waitFor(); await p.waitForTimeout(500); await tidy("buku");
  await c.close();
}

async function flow() {
  const { c, p, t, shot } = await open(1440, "id", "MNB-TEST-0001");
  await p.goto(`${B}/my-learning`); await t("ml-exam-text").waitFor();
  const back = await p.evaluate(() => { document.documentElement.classList.add("dark"); const c = getComputedStyle(document.querySelector(".ml .mcl-back")).backgroundColor; document.documentElement.classList.remove("dark"); return c; });
  ok(back === "rgb(255, 255, 255)", `tombol Kembali tetap putih di mode gelap (${back})`);
  // Pengingat ujian: tanggalnya sama dengan di Smart Exam Room
  const iso = (n) => { const d = new Date(Date.now() + n * 864e5); return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d); };
  if (await t("ml-exam-change").count()) await t("ml-exam-change").click();
  await t("ml-exam-date").fill(iso(45)); await t("ml-exam-save").click(); await t("ml-exam-change").waitFor();
  ok(/45 hari lagi/.test(await t("ml-exam-text").innerText()), `pengingat: ${await t("ml-exam-text").innerText()}`);
  await p.goto(`${B}/exam`); await t("reminder-days").waitFor(); ok(/^45\b/.test(await t("reminder-days").innerText()), "tanggal yang sama tampil di Smart Exam Room");
  // Jalan pintas: semuanya membuka halaman yang ada
  await p.goto(`${B}/my-learning`); await t("ml-class-intro").waitFor();
  const links = await p.evaluate(() => [...new Set([...document.querySelectorAll(".ml :is(.ml-go, .ml-classes, .ml-links, .ml-ability) a")].map((a) => a.getAttribute("href")))]);
  const bad = []; for (const h of links) { const r = await p.request.get(`${B}${h}`); if (!r.ok()) bad.push(`${h} ${r.status()}`); }
  ok(links.length >= 18 && !bad.length, `${links.length} jalan pintas terbuka ${bad.join(", ")}`);
  const data = await (await p.request.get(`${API}/my-learning`)).json();
  for (const x of data.classes.filter((x) => x.total)) ok((await t(`ml-class-${x.id}`).innerText()).includes(`${x.done} dari ${x.total}`), `kelas ${x.id} N${x.level}: ${x.done} dari ${x.total}`);
  await t("ml-go").click(); await p.waitForURL((u) => u.pathname !== "/my-learning"); ok(true, `Lanjutkan membuka ${new URL(p.url()).pathname}`);
  // Absensi: hari, jam mulai, jam selesai
  await p.goto(`${B}/my-learning`); await t("att-open").waitFor();
  ok(!(await t("att-db").count()), "absensi tertutup sebelum diklik");
  await t("att-open").click(); await t("att-table").waitFor();
  const row = await t("att-table").locator("tbody tr").first().innerText();
  ok(/\d{2}\.\d{2}/.test(row) && /Sen|Sel|Rab|Kam|Jum|Sab|Min/.test(row), `baris absensi berisi hari dan jam: ${row.replace(/\s+/g, " ").slice(0, 90)}`);
  await t("att-absent").click(); await p.waitForTimeout(200);
  const away = await t("att-table").locator("tbody tr").allInnerTexts(); ok(away.every((x) => /Tidak hadir/.test(x)), `saringan tidak hadir: ${away.length} baris`);
  await t("att-all").click();
  const [file] = await Promise.all([p.waitForEvent("download"), t("att-csv").click()]);
  const csv = readFileSync(await file.path(), "utf8"); ok(csv.startsWith("\ufeff") && csv.split("\n").length > 10, `CSV absensi ${csv.split("\n").length} baris: ${csv.split("\n")[0].trim()}`);
  // Menu di header: tanpa rapor, absensi langsung terbuka
  await p.goto(`${B}/`); await t("lp-my-learning").click(); await t("lp-ml-attendance").waitFor(); ok(!(await t("lp-ml-report").count()), "menu header tanpa rapor");
  await t("lp-ml-attendance").click(); await t("att-table").waitFor(); ok(true, "menu Absensi langsung membuka absensinya");
  await p.goto(`${B}/rapor/contoh`); ok(new URL(p.url()).pathname === "/my-learning", "tautan rapor lama ke My Learning");
  // Sertifikat yang pernah terbit tetap bisa diperiksa
  const mine = await (await p.request.get(`${API}/programs/enrollments`)).json();
  const kanji = (mine.items ?? mine.enrollments).find((e) => e.program === "kanji");
  const made = await p.request.post(`${API}/my-learning/certificates`, { data: { enrollment_id: kanji.id, name_kana: "ブディ・サントソ" } });
  ok(made.ok(), `sertifikat uji ${made.status()}`);
  const { code } = await made.json();
  const g = await open(390, "id"); await g.p.goto(`${B}/sertifikat/${code}`); await g.t("public-paper").waitFor(); await g.tidy("sertifikat-tamu", "main"); await g.c.close();
  await p.goto(`${B}/sertifikat/${code}`); await t("public-paper").waitFor(); await p.waitForTimeout(600); ok((await p.locator(".mlp").count()) === 1 && !(await spill(p, ".mlp")).length, "sertifikat satu lembar dan muat di kertas"); await shot("sertifikat-publik");
  const pdf = await pdfPages(p, () => p.locator(".ml-public-bar button").click()); ok(pdf.n === 1, `PDF sertifikat ${pdf.n} halaman`);
  ok((await p.request.get(`${API}/my-learning/students`)).status() === 403, "siswa tidak bisa membuka absensi siswa lain");
  // Hadir tercatat saat membuka kelas
  const seen = p.waitForResponse((x) => x.url().includes("/my-learning/presence"), { timeout: 15000 }).then((x) => x.status(), () => 0);
  await p.goto(`${B}/kanji/learn`); ok((await seen) === 204, "membuka kelas mencatat jam hadir");
  await c.close();
}

async function fresh() {
  const { c, p, t, tidy } = await open(360, "id", "MNB-TEST-0002");
  await p.goto(`${B}/my-learning`); await t("notebook-empty").waitFor(); await t("ml-exam-date").waitFor(); ok(/Kapan ujianmu/.test(await t("ml-exam-text").innerText()), "siswa baru ditanya tanggal ujiannya");
  await tidy("siswa-baru"); await t("att-open").click(); await t("att-db").waitFor(); await tidy("absensi-kosong"); await c.close();
}
async function admin() {
  const { c, p, t, tidy } = await open(1440, "id", process.env.E2E_EMAIL || "demo@example.com");
  await p.goto(`${B}/my-learning?siswa=MNB-TEST-0001#absensi`); await t("att-table").waitFor(); ok(/Budi Santoso/.test(await t("att-db").innerText()), "guru membuka absensi Budi dari tautan ruang kendali");
  ok((await t("att-student").inputValue()) === "MNB-TEST-0001", "pilihan siswa mengikuti tautannya"); await tidy("absensi-guru"); await c.close();
}
await flow();
await Promise.all([student(1440, "id"), student(390, "ja"), student(360, "id"), student(820, "en"), fresh(), admin()]);
await browser.close();
console.log(failed ? `${failed} gagal` : "Semua lolos"); process.exit(failed ? 1 : 0);
