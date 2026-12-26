// Halaman Kurikulum (docs/139): 101 alamat QR di buku cetak, tamu, siswa, akun official, pemutar suara, latihan, komputer sampai ponsel 360 px.
// Siapkan dulu: cd backend && python -m scripts.e2e_my_learning, akun admin lokal (E2E_EMAIL, E2E_PASSWORD), dan paket buku (BOOK=buku.zip).
// Isi buku berhak cipta dan tidak ada di repo. Tanpa BOOK hanya bagian publik dan keadaan terkunci yang diuji. BASE_URL dan OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { messy as findMessy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = `${B}/about/kurikulum`;
const OUT = process.env.OUT || "";
const BOOK = process.env.BOOK || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const PASSWORD = "DemoPass123!";
const ADMIN = process.env.E2E_EMAIL || "admin-e2e@example.com";
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const OUTLINE = JSON.parse(readFileSync(new URL("../frontend/src/components/about/curriculum-outline.json", import.meta.url)));
const QR = [...Array.from({ length: 65 }, (_, i) => `hari-${i + 1}`), ...Array.from({ length: 19 }, (_, i) => `h${i + 1}`), ...Array.from({ length: 17 }, (_, i) => `k${i + 1}`)];

async function open(W, who, lang = "id") {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", hasTouch: W < 700, deviceScaleFactor: 1 });
  c.setDefaultTimeout(12000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } }, lang);
  if (who) {
    const r = who.includes("@") ? await c.request.post(`${B}/api/v1/auth/login`, { data: { email: who, password: process.env.E2E_PASSWORD || PASSWORD } })
      : await c.request.post(`${B}/api/v1/student-portal/login`, { data: { student_id: who, password: PASSWORD } });
    ok(r.ok(), `masuk ${who}`);
  }
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 200)}`));
  const shot = async (n, full = false) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png`, fullPage: full }); };
  const wide = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  return { c, p, t: (x) => p.getByTestId(x), shot, wide };
}
const ready = (p, id) => p.locator(`[data-testid=cu-book][data-section="${id}"][data-ready=true]`).waitFor();

async function explained(W, lang) {
  const { c, p, t, shot, wide } = await open(W, null, lang);
  const r = await p.goto(PAGE); ok(r.status() === 200 && p.url() === PAGE, `${W} ${lang}: terbuka untuk tamu`);
  await t("cu-week-1").waitFor(); await p.waitForTimeout(400);
  await t("cu-week-1").locator("summary").click();
  const letters = OUTLINE.letters.filter((l) => l.d <= 5).length;
  ok((await t("cu-week-1").locator('a[href^="#h"]').count()) === 5 + letters, `${W} ${lang}: minggu 1 memuat lima hari dan ${letters} pertemuan huruf`);
  const m = await p.evaluate(findMessy, ".cu"); ok(!m.length, `${W} ${lang}: rapi ${m.join(" | ")}`);
  ok((await wide()) <= 0, `${W} ${lang}: tanpa geser samping`);
  await shot("penjelasan", true); await c.close();
}

async function guest() {
  const { c, p, t, shot } = await open(390, null);
  let bad = [];
  await p.goto(`${PAGE}#hari-1`);
  for (const id of QR) {
    await p.evaluate((h) => { location.hash = h; }, id);
    await p.locator(`[data-testid=cu-book][data-section="${id}"]`).waitFor({ timeout: 4000 }).catch(() => bad.push(id));
  }
  ok(!bad.length, `tamu: 101 alamat QR dikenali ${bad}`);
  await p.goto(`${B}/`); await p.goto(`${PAGE}#hari-12`);
  await p.locator('[data-testid^="cu-locked-"]').waitFor();
  ok((await p.locator(".cu-here").innerText()).startsWith("Hari 12."), "tamu: judul hari 12 tetap terlihat"); await shot("terkunci");
  for (const y of [0, 60, 150, 300]) {
    const over = await p.evaluate(async (y) => {
      scrollTo(0, y); await new Promise((r) => setTimeout(r, 250));
      const bar = document.querySelector(".cu-bar").getBoundingClientRect(), chat = document.querySelector(".snf")?.getBoundingClientRect();
      return !!chat && bar.top < chat.bottom - 1 && chat.top < bar.bottom - 1;
    }, y);
    ok(!over, `tamu: chat tidak menutupi tombol pindah bagian pada gulir ${y}`);
  }
  if (BOOK) {
    ok((await t("cu-login").getAttribute("href")) === "/login?next=%2Fabout%2Fkurikulum%23hari-12", "tamu: tombol Masuk kembali ke hari 12");
    const v = (await (await c.request.get(`${B}/api/v1/site/curriculum`)).json()).version;
    ok((await c.request.get(`${B}/api/v1/site/curriculum/${v}/sections/hari-12`)).status() === 401, "tamu: isi buku ditolak server");
    await t("cu-login").click(); await p.waitForURL(/\/login/);
    await p.locator('form:has(input[type="password"]) input').first().fill("MNB-TEST-0001"); await p.locator('form input[type="password"]').first().fill(PASSWORD); await p.locator('form:has(input[type="password"]) button[type="submit"]').click();
    await ready(p, "hari-12"); ok(true, "sesudah masuk langsung kembali ke hari 12");
  }
  await c.close();
}

async function official() {
  const { c, p, t, shot } = await open(1440, ADMIN);
  await p.goto(PAGE); await t("cu-official").waitFor();
  await t("cu-upload").setInputFiles(BOOK);
  await p.getByText(/Buku sudah tayang/).first().waitFor({ timeout: 90000 }); ok(true, "akun official mengunggah buku");
  await t("cu-official").scrollIntoViewIfNeeded(); await shot("official");
  ok(await t("cu-access-save").isDisabled() && (await t("cu-access-save").innerText()) === "Tersimpan", "akses: awalnya Tersimpan");
  const save = async () => { await t("cu-access-save").click(); await p.waitForFunction(() => document.querySelector("[data-testid=cu-access-save]").innerText === "Tersimpan"); };
  await t("cu-access-public").click(); ok((await t("cu-access-save").innerText()) === "Simpan", "akses: berubah menjadi Simpan"); await save();
  const g = await open(390, null); await g.p.goto(`${PAGE}#h3`); await ready(g.p, "h3"); ok(true, "akses semua orang: tamu bisa membuka"); await g.c.close();
  await t("cu-access-students").click(); await save();
  ok((await (await c.request.get(`${B}/api/v1/site/curriculum`)).json()).access === "students", "akses kembali untuk siswa");
  await c.close();
}

// PDF satu halaman yang sah
const PDF = (() => {
  let out = "%PDF-1.4\n"; const at = [];
  for (const [i, o] of ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 499 709]/Resources<<>>>>"].entries()) { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; }
  return Buffer.from(`${out}xref\n0 4\n0000000000 65535 f \n${at.map((x) => `${String(x).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size 4/Root 1 0 R>>\nstartxref\n${out.length}\n%%EOF`);
})();

// Panel unduh: akun official mengunggah dan mengunduh dua berkas, siswa baru melihatnya setelah diizinkan
async function downloads() {
  const files = { pdf: PDF, voiced: Buffer.from("<!doctype html><title>uji</title>") };
  const saved = async (page, kind) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByTestId(`cu-get-${kind}`).click()]); return { name: d.suggestedFilename(), data: readFileSync(await d.path()) }; };
  for (const W of [1440, 360]) {
    const { c, p, t, shot, wide } = await open(W, ADMIN);
    await p.goto(PAGE); await t("cu-to-download").click(); await t("cu-download").waitFor();
    await t("cu-put-pdf").setInputFiles({ name: "salah.pdf", mimeType: "application/pdf", buffer: files.voiced });
    await t("cu-file-pdf").getByText("Berkas ini bukan PDF").waitFor(); ok(true, `${W}: berkas yang salah ditolak dengan alasan`);
    for (const kind of ["pdf", "voiced"]) {
      await t(`cu-put-${kind}`).setInputFiles({ name: `buku.${kind === "pdf" ? "pdf" : "html"}`, mimeType: "application/octet-stream", buffer: files[kind] });
      await p.waitForFunction((k) => document.querySelector(`[data-testid=cu-get-${k}]:not(:disabled)`), kind);
      const got = await saved(p, kind); ok(got.data.equals(files[kind]) && got.name.startsWith("Introduce to Japanese"), `${W}: unduh ${kind} (${got.name})`);
    }
    await p.waitForTimeout(400); await shot("unduh"); ok((await wide()) <= 0, `${W}: panel unduh tanpa geser samping`);
    const m = await p.evaluate(findMessy, ".cu-get"); ok(!m.length, `${W}: panel unduh rapi ${m.join(" | ")}`);
    await c.close();
  }
  const a = await open(1440, ADMIN), s = await open(360, "MNB-TEST-0001");
  const set = (access) => a.c.request.put(`${B}/api/v1/admin/curriculum/download-access`, { data: { access } });
  await set("official");
  await s.p.goto(PAGE); await s.t("cu-start").waitFor(); await s.p.waitForTimeout(1500);
  ok(!(await s.t("cu-download").count()), "siswa: panel unduh tidak tampil sebelum diizinkan");
  await a.p.goto(PAGE); await a.t("cu-download-students").click(); await a.t("cu-download-save").click(); await a.p.waitForFunction(() => document.querySelector("[data-testid=cu-download-save]").innerText === "Tersimpan");
  await s.p.reload(); await s.t("cu-download").waitFor(); ok(!(await s.t("cu-put-pdf").count()) && !(await s.t("cu-file-voiced").count()), "siswa: hanya mengunduh PDF"); await s.shot("unduh-siswa");
  const own = (await saved(s.p, "pdf")).data; ok(own.subarray(0, 5).toString() === "%PDF-" && !own.equals(files.pdf), "siswa: mengunduh salinannya sendiri"); await a.c.close(); await s.c.close();
}

async function everyQr(W) {
  const { c, p } = await open(W, "MNB-TEST-0001");
  const bad = [];
  await p.goto(`${PAGE}#hari-1`); await ready(p, "hari-1");
  for (const id of QR) {
    await p.evaluate((h) => { location.hash = h; }, id);
    try {
      await ready(p, id);
      const s = await p.evaluate((x) => { const h = document.querySelector("[data-testid=cu-pages]"); const el = h.shadowRoot.getElementById(x); return { top: el?.getBoundingClientRect().top, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, pages: h.shadowRoot.querySelectorAll(".pg").length }; }, id);
      if (!(s.top >= 0 && s.top < 420) || s.over > 0 || !s.pages) bad.push(`${id} ${JSON.stringify(s)}`);
    } catch { bad.push(`${id} tidak terbuka`); }
  }
  ok(!bad.length, `${W}: 101 alamat QR membuka isi yang benar ${bad.slice(0, 5)}`);
  await c.close();
}

async function read(W) {
  const { c, p, t, shot, wide } = await open(W, "MNB-TEST-0001");
  const inside = (s) => p.locator(`[data-testid=cu-pages] ${s}`);
  const playing = (min = 0) => p.waitForFunction((m) => { const a = document.querySelector(".cu-book audio"); return a && !a.paused && a.currentTime > m && a.duration > 1; }, min);
  await p.goto(`${PAGE}#hari-16`); await ready(p, "hari-16"); await p.waitForTimeout(900); await shot("hari16");
  await t("cu-main").click(); await playing(); ok(/Berhenti/.test(await t("cu-main").innerText()), `${W}: percakapan berputar`);
  ok(await inside(".on").count() > 0, `${W}: kalimat yang terdengar ditandai`);
  await t("cu-slow").click(); ok((await p.evaluate(() => document.querySelector(".cu-book audio").playbackRate)) === 0.7, `${W}: tombol Pelan`); await t("cu-slow").click();
  await t("cu-main").click(); await p.waitForTimeout(150); ok(await p.evaluate(() => document.querySelector(".cu-book audio").paused), `${W}: berhenti`);
  await inside("[data-a]").nth(3).click(); await playing(); ok(true, `${W}: kalimat yang ditekan bersuara`);
  // Latihan kata sampai selesai
  await t("cu-quiz-open").click(); await t("cu-quiz").waitFor(); await p.waitForTimeout(400); await shot("latihan");
  const wrong = t("cu-quiz").locator("[data-ok=false]").first(); await wrong.click(); ok(await t("cu-quiz").locator(".is-wrong").count() === 1, `${W}: jawaban salah ditandai`);
  await t("cu-quiz").locator("[data-ok=true]").click(); await t("cu-quiz").getByText(/^2 dari/).waitFor(); ok(true, `${W}: jawaban benar lanjut ke soal berikutnya`);
  await p.keyboard.press("Escape"); await t("cu-quiz").waitFor({ state: "detached" });
  // Video goresan dan menulis di layar
  await p.evaluate(() => { location.hash = "h1"; }); await ready(p, "h1"); await p.waitForTimeout(500); await shot("h1");
  await inside(".vp").first().click(); await p.waitForTimeout(700);
  ok(await inside(".vid.main").count() === 1 && Number(await inside(".vid input").first().inputValue()) > 0, `${W}: video goresan berputar`);
  await inside(".tulis").first().click(); const canvas = inside("canvas").first(); await canvas.evaluate((x) => window.scrollBy(0, x.getBoundingClientRect().top - 120));
  const b = await canvas.boundingBox(); await p.mouse.move(b.x + 60, b.y + 60); await p.mouse.down(); await p.mouse.move(b.x + 140, b.y + 110, { steps: 6 }); await p.mouse.up();
  ok(await canvas.evaluate((x) => x.getContext("2d").getImageData(0, 0, x.width, x.height).data.some(Boolean)), `${W}: menulis di layar`); await shot("menulis");
  // Pindah bagian, tujuan di dalam bagian, dan tombol kembali
  await t("cu-next").click(); await ready(p, "hari-2"); ok(true, `${W}: tombol berikutnya`);
  await p.goBack(); await ready(p, "h1"); ok(true, `${W}: tombol kembali peramban`);
  await p.evaluate(() => { location.hash = "latihan-20"; }); await ready(p, "hari-20"); await p.waitForTimeout(700);
  const y = await p.evaluate(() => document.querySelector("[data-testid=cu-pages]").shadowRoot.getElementById("latihan-20").getBoundingClientRect().top);
  ok(y > -5 && y < 300, `${W}: tautan latihan-20 langsung ke latihannya (${Math.round(y)})`);
  await t("cu-part").selectOption("sampul"); await ready(p, "sampul"); await p.waitForTimeout(500); await shot("sampul");
  ok((await wide()) <= 0, `${W}: tanpa geser samping`);
  const float = await p.locator(".snf-open:visible").boundingBox(); const bar = await p.locator(".cu-bar").boundingBox();
  ok(!float || float.y + float.height <= bar.y + 1, `${W}: chat Sensei tidak menutupi pemutar`);
  await t("cu-overview").click(); await t("cu-resume").waitFor(); ok((await t("cu-resume").getAttribute("href")) === "#sampul", `${W}: Lanjutkan ke bagian terakhir`);
  await p.locator('[data-testid="lp-explore"]:visible, .lp-menu-btn:visible').first().click(); await t("lp-menu-curriculum").waitFor();
  ok((await t("lp-menu-curriculum").getAttribute("href")) === "/about/kurikulum", `${W}: Kurikulum ada di panel Jelajahi`); await shot("menu");
  await c.close();
}

async function favorite() {
  const { c, p } = await open(1440, "MNB-TEST-0001");
  await p.goto(`${PAGE}#hari-16`); await ready(p, "hari-16");
  await p.evaluate(() => { const root = document.querySelector("[data-testid=cu-pages]").shadowRoot; const el = [...root.querySelectorAll("[lang=ja]")].find((e) => /[ぁ-ん]{3}/.test(e.textContent) && !e.closest("svg") && e.textContent.length < 12); el.scrollIntoView({ block: "center" }); getSelection().setBaseAndExtent(el, 0, el, el.childNodes.length); });
  await p.locator("[data-testid=collect-toolbar], .collect-toolbar, [role=toolbar]").first().waitFor({ timeout: 5000 }).then(() => ok(true, "teks yang disorot di buku bisa disimpan ke Favorit"), () => ok(false, "teks yang disorot di buku bisa disimpan ke Favorit"));
  await c.close();
}

if (BOOK) { await official(); await downloads(); }
await Promise.all([guest(), explained(1440, "id"), explained(390, "en")]);
await Promise.all([explained(1024, "ja"), explained(360, "id"), explained(360, "ja")]);
if (BOOK) { await Promise.all([read(1440), read(390), favorite()]); await Promise.all([read(360), read(1024), everyQr(1440)]); await everyQr(360); }
await browser.close();
console.log(failed ? `${failed} GAGAL` : "semua lulus");
process.exit(failed ? 1 : 0);
