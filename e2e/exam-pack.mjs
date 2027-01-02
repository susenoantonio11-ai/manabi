// Paket simulasi dari ZIP (docs/193): diunggah akun official di Tambah Materi > Semua materi, terdaftar di daftar paket Simulasi JFT, dan dikerjakan utuh.
// Siapkan: akun admin lokal (E2E_EMAIL, E2E_PASSWORD) dan PACK=paket.zip (isi soal tidak ada di repo). OUT, WIDTHS, BASE_URL opsional. TIPS=1 = paketnya punya コツ, LANG_MAKE=1 = satu bahasa ikut disiapkan (AI mock).
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { OUT = "", PACK = "" } = process.env;
const WIDTHS = (process.env.WIDTHS || "1440,390,360").split(",").map(Number);
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ADMIN = process.env.E2E_EMAIL || "admin-e2e@example.com";
if (!PACK) throw new Error("PACK=paket.zip wajib diisi");
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

async function open(W) {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", hasTouch: W < 700, extraHTTPHeaders: { origin: B } });
  c.setDefaultTimeout(15000);
  await c.addInitScript(() => { try { localStorage.setItem("manabi.locale", "id"); } catch { /* halaman kosong */ } addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); });
  const r = await c.request.post(`${B}/api/v1/auth/login`, { data: { email: ADMIN, password: PASSWORD } });
  if (!r.ok()) throw new Error(`gagal masuk: ${r.status()}`);
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 300)}`));
  const shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}.png` }); };
  const wide = async (name) => { const n = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(n <= 0, `${W} ${name}: tanpa geser samping (${n})`); };
  return { c, p, t: (x) => p.getByTestId(x), shot, wide };
}
const post = (c, path, data) => c.request.post(`${B}/api/v1${path}`, { data }).then((r) => r.json());

async function run(W, first) {
  const { c, p, t, shot, wide } = await open(W);
  await p.goto(`${B}/course/add-material?section=all`);
  await t("exam-packs").waitFor();
  if (first) {
    await t("exam-packs-file").setInputFiles(PACK);
    await t("exam-packs-note").waitFor({ timeout: 120000 });
    ok(/terdaftar|sudah ada/.test(await t("exam-packs-note").innerText()), "paket diunggah");
  }
  await t("exam-packs-list").locator("b").first().waitFor(); // daftar dimuat sesudah bagiannya tampil
  const names = await t("exam-packs-list").locator("b").allInnerTexts();
  // Rak per ujian dan level (docs/200): enam rak tetap, rak pertama yang berisi terbuka, dan rak bisa dibuka-tutup.
  const shelves = await t("exam-packs-list").locator("details").evaluateAll((l) => l.map((d) => ({ id: d.dataset.testid, open: d.open, n: d.querySelectorAll("li").length })));
  ok(["jft", "n5", "n4", "n3", "n2", "n1"].every((k, i) => shelves[i]?.id === `exam-shelf-${k}`), `${W} enam rak berurutan: JFT, N5 sampai N1`);
  ok(shelves.filter((s) => s.open).length === 1 && shelves.find((s) => s.open)?.n > 0, `${W} hanya rak pertama yang berisi terbuka`);
  const shut = shelves.find((s) => !s.open);
  await t(shut.id).locator("summary").click();
  ok(await t(shut.id).evaluate((d) => d.open), `${W} rak ${shut.id} terbuka saat ditekan`);
  await wide("rak terbuka");
  await t(shut.id).locator("summary").click();
  ok(names.length > 0 && names.every((n) => /^(JFT|JLPT\.N[1-5])\.Simulasi\.\d{4}$/.test(n)), `${W} paket tertulis di Tambah Materi (${names.join(", ")})`);
  if (first) {
    // Ganti isi paket (docs/198): ZIP yang sama dikirim lagi, jumlah paket dan soalnya tidak bertambah
    await t("exam-packs-swap").setInputFiles(PACK);
    await p.getByText(/diganti isinya/).waitFor({ timeout: 180000 });
    const again = await t("exam-packs-list").locator("b").allInnerTexts();
    ok(again.length === names.length, `isi paket diganti tanpa paket kedua (${again.length})`);
  }
  await t("exam-packs").scrollIntoViewIfNeeded();
  await shot("paket");
  await wide("Tambah Materi");
  // Tinjau isi paket (docs/207): semua bagian terbaca, lalu ditarik dan diterbitkan lagi
  const target = names[0];
  const shelf = p.locator("details", { has: t(`pack-view-${target}`) });
  if (!(await shelf.evaluate((d) => d.open))) await shelf.locator("summary").click();
  await t(`pack-view-${target}`).click();
  await t("pack-desk").locator("article").first().waitFor();
  const parts = t("pack-desk").locator('[data-testid^="pack-part-"]');
  const count = await parts.count();
  ok(count >= 4, `${W} semua bagian paket ada (${(await parts.allInnerTexts()).join(", ")})`);
  for (let i = 0; i < count; i++) {
    await parts.nth(i).click();
    const id = (await parts.nth(i).getAttribute("data-testid")).replace("pack-part-", "");
    ok(await t("pack-desk").locator("article").first().locator(".t-why").isVisible(), `${W} ${id}: soal dan pembahasannya tampil`);
    if (id === "reading") ok(await t("pack-desk").locator(".t-pas").first().isVisible(), `${W} bacaannya tampil`);
    if (id === "listening") ok(await t("pack-desk").getByTestId("audio-player").first().isVisible(), `${W} audionya tampil`);
    await wide(`tinjau ${id}`);
    await shot(`tinjau-${id}`);
  }
  // コツ dan bahasa siswa (docs/208)
  ok(/Simulasi[\s\S]*Persiapan/.test(await t("pack-rooms").innerText()), `${W} tertulis paket ini tampil di Simulasi dan Persiapan`);
  await t("pack-langs").waitFor();
  ok((await t("pack-langs").locator("li").count()) === 12, `${W} 12 bahasa siswa bisa disiapkan`);
  if (process.env.TIPS) ok(/コツ/.test(await t("pack-desk").locator("article").first().locator(".t-why").innerText()), `${W} コツ tampil di soal`);
  if (first && process.env.LANG_MAKE) {
    await t("pack-lang-make-vi").click();
    ok(/token/.test(await t("pack-lang-vi").innerText()), "perkiraan pemakaian AI tertulis sebelum disiapkan");
    await shot("bahasa-tanya");
    await t("pack-lang-make-vi-yes").click();
    await t("pack-lang-note").waitFor({ timeout: 600000 });
    ok(/Siap/.test(await t("pack-lang-vi").innerText()), `bahasa Vietnam siap (${(await t("pack-lang-note").innerText()).slice(0, 60)})`);
  }
  await t("pack-langs").scrollIntoViewIfNeeded();
  await wide("bahasa siswa");
  await shot("bahasa");
  if (await t("pack-pull").count()) {
    await t("pack-pull").click();
    await t("pack-pull-yes").click();
  }
  await t("pack-publish").waitFor();
  await wide("ditinjau");
  await t("pack-back").click();
  await t("exam-packs-list").getByText("Ditinjau", { exact: false }).waitFor();
  await t("exam-packs").scrollIntoViewIfNeeded();
  await wide("rak ditinjau");
  await shot("rak-ditinjau");
  await t(`pack-view-${target}`).click();
  await t("pack-publish").click();
  await shot("terbitkan");
  await t("pack-publish-yes").click();
  await t("pack-pull").waitFor();
  ok(true, `${W} paket ditarik lalu diterbitkan lagi`);
  if (!names.some((n) => n.startsWith("JFT."))) return void (await c.close());
  // Daftar paket Simulasi JFT dan satu paket dikerjakan utuh
  const { packages } = await post(c, "/practice/setup/packages", { kind: "jft" });
  const mine = packages.filter((x) => names.some((n) => n.startsWith("JFT.") && n.endsWith(x.title.replace("Simulasi ", ".")))); // namanya "Simulasi 0001" di ruang ujian (docs/250)
  ok(mine.length === names.filter((n) => n.startsWith("JFT.")).length, `${W} semua paket ada di daftar paket Simulasi JFT (${mine.length})`);
  const plan = await post(c, "/practice/setup/plan", { kind: "jft", source: "pick", package_ids: [mine[0].id] });
  ok(plan.total === mine[0].questions && plan.rows.length === 4, `${W} paket dikerjakan utuh (${plan.total} dari ${mine[0].questions} soal)`);
  // Dipilih lewat panel di Smart Exam Room
  await p.goto(`${B}/exam?type=jft`);
  await p.waitForLoadState("networkidle");
  await shot("exam");
  const s = await post(c, "/practice/setup/start", { kind: "jft", source: "pick", package_ids: [mine[0].id] });
  await p.goto(`${B}/practice/session/${s.id}`);
  await p.waitForLoadState("networkidle");
  await p.waitForTimeout(1500);
  ok((await p.locator("img").evaluateAll((a) => a.filter((i) => i.naturalWidth > 100 && i.getBoundingClientRect().width > 100).length)) > 0, `${W} gambar soal pertama tampil`);
  await shot("soal-1");
  await wide("ruang ujian");
  await c.close();
}
let first = true;
for (const W of WIDTHS) { await run(W, first); first = false; }
await browser.close();
console.log(failed ? `GAGAL ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
