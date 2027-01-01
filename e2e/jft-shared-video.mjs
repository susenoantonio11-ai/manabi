// E2E docs/190: satu pembahasan per pola, dipakai kelas Grammar JLPT dan kelas Grammar JFT.
// 1) Pelajaran JFT bawaan yang polanya sama dengan pola kelas JLPT ikut memakai pembahasannya, dengan label JFT.
// 2) Akun official mencentang pola di Tambah Materi > Video Sensei (program JFT): Simpan lalu Tersimpan, polanya tampil di kelas JFT.
// 3) Tidak ada pola kedua, dan panelnya tidak membuat halaman bergeser ke samping di 360 px.
// Butuh AI_PROVIDER=mock, STUDENT_PORTAL_GATE=false, dan akun demo berperan admin. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const errors = [];
const open = async (width, height) => {
  const c = await browser.newContext({ viewport: { width, height }, locale: "id-ID", deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: "reduce", extraHTTPHeaders: { origin: B } });
  await c.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const auth = await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  if (!auth.ok()) throw new Error(`masuk gagal ${auth.status()}`);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  return p;
};
const page = await open(1440, 900);
const get = async (p) => (await page.request.get(`${B}/api/v1${p}`)).json();
const post = async (p, data) => {
  const r = await page.request.post(`${B}/api/v1${p}`, { data });
  if (!r.ok()) throw new Error(`${p} ${r.status()} ${await r.text()}`);
  return r.json();
};
const at = (id) => page.locator(`[data-testid=${id}]:visible`);
const shot = async (p, name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png` });

// Pola kelas JLPT: ～たい (sama dengan pelajaran JFT g3) dan satu pola lain untuk dicentang
const all = (await get("/grammar")).filter((g) => !g.owned);
const tai = all.find((g) => g.pattern.replace(/[～〜~]/g, "") === "たい");
ok(tai, "pola ～たい ada di kelas JLPT");
const other = all.find((g) => g.jlpt_level === tai.jlpt_level && g.id !== tai.id && !["てください"].includes(g.pattern.replace(/[～〜~]/g, "")));
await post("/admin/explainers/jft-patterns", { off: all.filter((g) => g.in_jft).map((g) => g.id) });
const before = all.length;

// Pembahasan dibuat SEKALI, untuk pola kelas JLPT
const approved = async (key) => {
  if ((await get(`/study/explainers?key=${encodeURIComponent(key)}`)).length) return;
  const [x] = await post("/admin/explainers", { key, modes: ["quick"] });
  for (let i = 0; i < 60; i++) {
    const s = (await get(`/admin/explainers/${x.id}`)).status;
    if (s === "review") break;
    if (s === "failed") throw new Error("naskah gagal dibuat");
    await page.waitForTimeout(500);
  }
  await post(`/admin/explainers/${x.id}/approve`, {});
};
for (const g of [tai, other]) await approved(`grammar:${g.id}`);

/** Maju sampai adegan yang menulis level di papan, lalu pastikan labelnya milik kelas JFT. */
const label = async () => {
  await at("explainer-track").waitFor({ timeout: 30000 });
  for (let i = 0; i < 8; i++) {
    const text = await at("virtual-panel-explain").innerText();
    if (/N[1-5]\b/.test(text.replace(/JLPT N\d/g, ""))) throw new Error(`papan masih menulis level JLPT: ${text.slice(0, 120)}`);
    if (text.includes("JFT A")) return;
    await at("explainer-track").press("ArrowRight"); // di komputer bagiannya dipilih dari Alur (docs/239)
    await page.waitForTimeout(300);
  }
  throw new Error("label JFT tidak tampil di papan");
};

// 1) Pelajaran JFT bawaan memakai pembahasan pola yang sama
await page.goto(`${B}/course/jft/grammar?view=class&lesson=g3&tab=explain`);
await at("virtual-panel-explain").waitFor({ timeout: 60000 });
await label();
ok(new URL(page.url()).pathname === "/course/jft/grammar", "siswa tetap di kelas JFT saat menonton");
ok(true, "papan memakai label JFT, bukan level JLPT");
const notes = [];
page.on("request", (r) => r.url().includes("/study/notes/") && notes.push(decodeURIComponent(r.url())));
await shot(page, "jft-pelajaran-bawaan-1440");
await page.goto(`${B}/course/jft/grammar?view=class&lesson=g1&tab=explain`);
await at("virtual-panel-explain").waitFor();
await page.waitForTimeout(1500);
ok(!(await at("explainer-track").count()), "pelajaran tanpa pola yang sama tidak mendapat pembahasan pola lain");
ok(notes.length > 0 && notes.every((u) => u.includes("lesson:jft-grammar-")), "catatan siswa tetap di kunci pertemuan JFT");

// 2) Tambah Materi: centang pola untuk JFT
await page.goto(`${B}/course/add-material?section=explainer`);
await at("desk-program-jft").click();
await at(`desk-level-${tai.jlpt_level}`).click();
await at("jft-share-open").click();
await at(`jft-share-${other.id}`).waitFor();
ok(await at("jft-share-save").isDisabled(), "tombol Simpan mati selama belum ada perubahan");
await at(`jft-share-${other.id}`).check();
ok((await at("jft-share-status").innerText()).includes("1 pola ditambahkan"), "perubahan yang belum disimpan tertulis");
await shot(page, "jft-share-1440");
await at("jft-share-save").click();
await page.waitForFunction(() => document.querySelector("[data-testid=jft-share-save]")?.textContent.includes("Tersimpan"));
ok(await at("jft-share-save").isDisabled(), "Simpan lalu Tersimpan");
const shared = await get("/grammar?jft=true");
ok(shared.length === 1 && shared[0].id === other.id, "hanya pola yang dicentang yang masuk kelas JFT");
ok((await get("/grammar")).filter((g) => !g.owned).length === before, "tidak ada pola kedua");

// Polanya tampil di kelas JFT dengan pembahasan yang sama
await page.goto(`${B}/course/jft/grammar?view=class&lesson=${other.id}&tab=explain`);
await at("virtual-panel-explain").waitFor({ timeout: 60000 });
await label();
ok(true, "pola yang dicentang membuka pembahasannya di kelas JFT");
const same = await get(`/study/explainers?key=grammar:${other.id}`);
ok(same.length === 1, "pembahasannya satu, kunci yang sama dengan kelas JLPT");
await shot(page, "jft-pola-tambahan-1440");

// Diedit lewat kelas JLPT: tanda JFT tidak hilang. Lalu dilepas lagi dari daftar.
await page.goto(`${B}/course/add-material?section=explainer`);
await at("desk-program-jft").click();
await at(`desk-level-${tai.jlpt_level}`).click();
await at("jft-share-open").click();
await at(`jft-share-${other.id}`).waitFor();
ok(await at(`jft-share-${other.id}`).isChecked(), "pilihan tersimpan terbaca lagi");

// 3) Ponsel 360 px
const phone = await open(360, 740);
await phone.goto(`${B}/course/add-material?section=explainer`);
await phone.locator("[data-testid=desk-program-jft]:visible").click();
await phone.locator(`[data-testid=desk-level-${tai.jlpt_level}]:visible`).click();
await phone.locator("[data-testid=jft-share-open]:visible").click();
await phone.locator(`[data-testid=jft-share-${other.id}]:visible`).waitFor();
await phone.locator("[data-testid=jft-share]:visible").scrollIntoViewIfNeeded();
ok(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "360 px: tidak ada geser samping");
const list = await phone.locator("[data-testid=jft-share-list]:visible").boundingBox();
ok(list.height <= 740 * 0.62 + 2, "360 px: daftar digulung, tidak memanjang");
await shot(phone, "jft-share-360");

await at(`jft-share-${other.id}`).uncheck();
await at("jft-share-save").click();
await page.waitForFunction(() => document.querySelector("[data-testid=jft-share-save]")?.textContent.includes("Tersimpan"));
ok((await get("/grammar?jft=true")).length === 0, "pola bisa dilepas lagi dari kelas JFT");
ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
console.log("SELESAI");
