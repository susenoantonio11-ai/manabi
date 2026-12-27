// Buku kurikulum 文法 N4, N3, N2, dan N1 (docs/144, docs/146, docs/150, docs/157), LEVEL=4 (bawaan), 3, 2, atau 1: 120, 152, 150, atau 149 alamat QR, penjelasan, pemutar suara, soal di halaman, susunan Grammar Smart Classroom, dan naskah siap di Tambah Materi.
// Siapkan: cd backend && python -m scripts.e2e_my_learning, akun admin lokal (E2E_EMAIL, E2E_PASSWORD), dan paket buku (BOOK=buku-bunpou-n4.zip, buku-bunpou-n3.zip, buku-bunpou-n2.zip, atau buku-bunpou-n1.zip).
// Isi buku berhak cipta dan tidak ada di repo. Tanpa BOOK hanya penjelasan dan keadaan belum tersedia yang diuji. OUT, WIDTHS, BASE_URL opsional.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = `${B}/about/kurikulum`;
const { OUT = "", BOOK = "" } = process.env;
const WIDTHS = (process.env.WIDTHS || "1440,390,360").split(",").map(Number);
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ADMIN = process.env.E2E_EMAIL || "admin-e2e@example.com";
const LV = process.env.LEVEL || "4";
/** Yang berbeda di setiap buku. `many` = bagian yang diperiksa satu per satu. */
const { lessons: QRS, weeks: WEEKS, many: SPOTS } = {
  4: { lessons: 120, weeks: 12, many: ["cara", "minggu-1", "9", "daftar-1", "93", "lisensi"] },
  3: { lessons: 152, weeks: 15, many: ["penerbit", "cara", "minggu-1", "pertemuan-1", "10", "46", "daftar-1", "100", "144", "152", "daftar-4", "lisensi"] },
  2: { lessons: 150, weeks: 14, many: ["penerbit", "cara", "minggu-1", "pertemuan-1", "12", "44", "daftar-1", "100", "134", "150", "daftar-4", "lisensi"] },
  1: { lessons: 149, weeks: 14, many: ["penerbit", "cara", "minggu-1", "pertemuan-1", "12", "44", "daftar-1", "100", "134", "149", "daftar-4", "lisensi"] },
}[LV];
const N = `n${LV}`;
const STUDENT = "MNB-TEST-0001";
const OUTLINE = JSON.parse(readFileSync(new URL(`../frontend/src/components/about/curriculum-n${LV}-outline.json`, import.meta.url)));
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

async function overview(W, lang) {
  const { c, p, t, shot, tidy, wide } = await open(W, null, lang);
  await p.goto(`${PAGE}#bunpou-${N}`);
  await t(`cu-${N}`).waitFor();
  ok((await p.locator(".cu-week").count()) === WEEKS, `${W} ${lang}: ${WEEKS} minggu`);
  await t("cu-week-3").locator("summary").click();
  ok((await t("cu-week-3").locator("li a").count()) === OUTLINE.lessons.filter((l) => l.w === 3).length, `${W} ${lang}: isi minggu 3`);
  await wide(`penjelasan ${lang}`);
  await tidy(`penjelasan ${lang}`, "[data-testid=curriculum]");
  await shot("penjelasan", true);
  await t("cu-books").getByRole("link", { name: "Introduce to Japanese" }).click();
  await p.locator('a[href="#hari-1"]').first().waitFor();
  ok(true, `${W} ${lang}: pindah ke buku pertama`);
  await c.close();
}

async function qr() {
  const { c, p } = await open(390, null);
  await p.goto(`${PAGE}#${N}-1`);
  const bad = [];
  for (const l of OUTLINE.lessons) {
    await p.evaluate((n) => { location.hash = n; }, `${N}-${l.n}`);
    await p.locator(`[data-testid=cu-book][data-section="${N}-${l.n}"]`).waitFor().catch(() => bad.push(l.n));
  }
  ok(OUTLINE.lessons.length === QRS && !bad.length, `${QRS} alamat QR dikenali tanpa login ${bad.join(",")}`);
  await c.close();
}

async function upload() {
  const { c, p, t } = await open(1440, ADMIN);
  await p.goto(`${PAGE}#bunpou-${N}`);
  await t("cu-upload").setInputFiles(BOOK);
  const done = await p.getByText(/Buku sudah tayang/).waitFor({ timeout: 110000 }).then(() => true, () => false);
  ok(done, `paket diunggah ${done ? "" : await p.locator(".cu-error").allInnerTexts()}`);
  ok((await t(`cu-file-${N}-pdf-4`).count()) === 1 && (await t("cu-file-pdf").count()) === 0, `panel unduh berisi empat jilid N${LV} saja`);
  await c.close();
}

async function reader(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(`${PAGE}#${N}-1`);
  await ready(p, `${N}-1`);
  await p.waitForTimeout(500);
  await wide("buku");
  await shot("buku");
  await t("cu-main").click();
  const lit = await p.waitForFunction(() => document.querySelector("[data-testid=cu-pages]").shadowRoot.querySelector(".dlg .on"), null, { timeout: 8000 }).then(() => true, () => false);
  ok(lit, `${W} percakapan berbunyi`);
  await t("cu-main").click();
  await p.locator(".t[data-a]").first().click();
  ok(await p.waitForFunction(() => { const a = document.querySelector("audio"); return !a.paused && a.currentTime > 0; }, null, { timeout: 6000 }).then(() => true, () => false), `${W} satu kalimat berbunyi`);
  const q = p.locator('.pil[data-soal="1-1"]');
  const key = await q.getAttribute("data-kunci");
  await q.locator(`button[data-n="${key === "1" ? 2 : 1}"]`).click();
  ok(await p.locator(".so:has([data-soal=\"1-1\"]) .jw").isHidden(), `${W} pembahasan tertutup setelah salah`);
  await q.locator(`button[data-n="${key}"]`).click();
  ok(await p.locator(".so:has([data-soal=\"1-1\"]) .jw").isVisible(), `${W} pembahasan terbuka setelah benar`);
  ok((await p.locator(".skor[data-t]").first().textContent()).includes("Benar 0 dari 1"), `${W} skor dari jawaban pertama`);
  await shot("soal");
  await t("cu-next").click();
  await ready(p, `${N}-2`);
  await p.goBack();
  await ready(p, `${N}-1`);
  for (const id of SPOTS.map((x) => `${N}-${x}`)) {
    await p.evaluate((x) => { location.hash = x; }, id);
    await ready(p, id);
    await p.waitForTimeout(200);
    await wide(id);
  }
  await p.evaluate((x) => { location.hash = x; }, `bunpou-${N}`);
  await t("cu-resume").waitFor();
  ok(true, `${W} tombol lanjutkan ada`);
  await c.close();
}

async function classroom(W) {
  const { c, p, t, shot, wide } = await open(W, STUDENT);
  await p.goto(`${B}/grammar/learn?view=class&tab=material&level=${LV}`);
  await t("class-shell").waitFor();
  await t("book-lesson").waitFor();
  await p.waitForTimeout(500);
  const id = await t("book-lesson").getAttribute("data-section");
  ok(id === `${N}-1`, `${W} kelas mulai dari pola 1 di buku (${id})`);
  await t("book-lesson-play").click();
  ok(await p.waitForFunction(() => document.querySelector("[data-testid=book-lesson-pages]").shadowRoot.querySelector(".dlg .on"), null, { timeout: 8000 }).then(() => true, () => false), `${W} suara buku di kelas`);
  await wide("kelas");
  await shot("kelas-materi");
  if (W > 1000) {
    const names = await p.locator("[data-testid^=grammar-group-]").allInnerTexts();
    ok(names.length >= WEEKS && names[0].includes(OUTLINE.weeks[0].t), `roadmap menurut minggu di buku (${names.length})`);
    ok((await t("grammar-book-extra").count()) >= 1, "bengkel mingguan ada di roadmap");
  }
  await p.goto(`${B}/grammar/learn?view=class&tab=board&level=${LV}`);
  await t("class-shell").waitFor();
  await p.waitForTimeout(800);
  await shot("kelas-papan");
  await c.close();
}

/** Pemilih pola di Tambah Materi: modul dan urutannya sama persis dengan roadmap kelas Grammar (docs/147), di semua level. */
const WITH_BOOK = [4, 3, 2, 1];
async function picker() {
  const { c, p, t, shot } = await open(1440, ADMIN);
  for (const level of [5, 4, 3, 2, 1]) {
    await p.goto(`${B}/grammar/learn?view=class&level=${level}`);
    await t("grammar-roadmap").waitFor();
    await p.locator("[data-testid=grammar-group-1]").waitFor({ timeout: 4000 }).catch(() => {});
    await p.evaluate(() => document.querySelectorAll("[data-testid^=grammar-group-][aria-expanded=false]").forEach((e) => e.click()));
    await p.locator("[data-testid^=grammar-group-][aria-expanded=false]").first().waitFor({ state: "detached" });
    const room = await p.evaluate(() => [...document.querySelectorAll("[data-testid^=grammar-group-]")].map((g) => [g.querySelector("b").textContent.trim(), ...[...g.parentElement.querySelectorAll("[data-testid=grammar-point-row] [lang=ja]")].map((x) => x.textContent.trim())]));
    await p.goto(`${B}/course/add-material?section=explainer`);
    await t(`desk-level-${level}`).click();
    await p.waitForFunction(([n, book]) => [...document.querySelectorAll("[data-testid=exv-grammar] optgroup")].some((g) => book ? g.label.includes("Modul 02") : g.label.includes(`N${n}`)), [level, WITH_BOOK.includes(level)]);
    const list = await p.evaluate(() => [...document.querySelectorAll("[data-testid=exv-grammar] optgroup")].map((g) => [g.label, ...[...g.children].map((o) => o.text)]));
    const same = list.slice(0, room.length).map(([name, ...rows]) => [name, ...rows.map((x) => x.replace(/^(▶ )?\d+\. /, "").replace(/( · N\d)? · \d+ soal.*$/, ""))]);
    ok(JSON.stringify(same) === JSON.stringify(room), `N${level}: ${room.length} modul dan ${room.flat().length - room.length} pola di Tambah Materi sama dengan kelas${JSON.stringify(same) === JSON.stringify(room) ? "" : `\n${JSON.stringify(room).slice(0, 400)}\n${JSON.stringify(same).slice(0, 400)}`}`);
    if (WITH_BOOK.includes(level)) {
      const info = await (await c.request.get(`${B}/api/v1/site/curriculum?book=bunpou-n${level}`)).json();
      const ids = await p.evaluate(() => [...document.querySelectorAll("[data-testid=exv-grammar] optgroup option")].map((o) => o.value.slice(8)));
      const known = new Set([...info.patterns.map((x) => x.grammar_id), ...info.with_video]);
      ok(list.length === room.length && ids.length > 100 && ids.every((x) => known.has(x)), `N${level}: hanya pola di buku dan yang sudah ada video (${ids.length})`);
    } else ok(list.slice(room.length).every(([name]) => name.includes(`N${level}`)) && list.length > room.length, `N${level}: ${list.slice(room.length).reduce((n, g) => n + g.length - 1, 0)} pola yang belum ada di kelas tetap ada di bawahnya`);
  }
  await shot("pemilih-pola");
  await c.close();
}

async function script(W, lang) {
  const { c, p, t, shot, tidy, wide } = await open(W, ADMIN, lang);
  const info = await (await c.request.get(`${B}/api/v1/site/curriculum?book=bunpou-${N}`)).json();
  await p.goto(`${B}/course/add-material?section=explainer`);
  await t("exv-make").waitFor();
  const id = info.patterns[W % 100].grammar_id;
  await t(`desk-level-${LV}`).click();
  await p.waitForFunction((v) => [...document.querySelector("[data-testid=exv-grammar]").options].some((o) => o.value === v), `grammar:${id}`);
  await t("exv-grammar").selectOption(`grammar:${id}`);
  await t("exv-ready").waitFor();
  ok((await t("exv-ready").innerText()).includes("皆さん、こんにちは"), `${W} ${lang}: naskah siap muncul begitu polanya dipilih`);
  await t("exv-ready").scrollIntoViewIfNeeded();
  await tidy(`naskah siap ${lang}`, "[data-testid=exv-ready]");
  await wide("Tambah Materi");
  await shot("naskah-siap");
  await t("exv-ready-open").click();
  await p.locator(".v-room:not([hidden])").waitFor();
  await p.waitForTimeout(800);
  ok((await p.locator(".v-room:not([hidden])").innerHTML()).includes("皆さん"), `${W} ${lang}: naskahnya terbuka dan bisa diubah`);
  await shot("naskah-terbuka");
  await c.close();
}

const ONLY = process.env.ONLY?.split(",");
const run = async (name, f) => { if (!ONLY || ONLY.includes(name)) await f().catch((e) => ok(false, `${name}: ${String(e).slice(0, 400)}`)); };
await run("overview", () => Promise.all([overview(1440, "id"), overview(360, "id"), overview(390, "en"), overview(1440, "ja")]));
await run("qr", qr);
if (BOOK) {
  await run("upload", upload);
  for (const W of WIDTHS) await Promise.all([run("reader", () => reader(W)), run("class", () => classroom(W))]);
  await run("picker", picker);
  await run("script", () => Promise.all([script(1440, "id"), script(360, "id"), script(390, "en")]));
}
await browser.close();
console.log(failed ? `${failed} gagal` : "Semua lulus");
process.exit(failed ? 1 : 0);
