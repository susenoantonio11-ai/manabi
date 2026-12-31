// E2E Smart Exam Room (docs/120, docs/226): ruang ujian dan Question Bank Analytics di satu halaman, tamu, cek perangkat, anti-cheat, contoh
// soal, simulasi sampai hasil, alamat lama, tiga bahasa, dan lebar layar. Butuh akun admin lokal. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const errors = [];
const browser = await chromium.launch();
const context = async (locale, more = {}) => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", ...more });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* about:blank */ } }, locale);
  c.on("page", (p) => p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`)));
  return c;
};
const open = async (c, path) => { const p = await c.newPage(); await p.goto(`${B}${path}`); await p.getByTestId("exam-room").waitFor(); return p; };
const text = (p, id) => p.getByTestId(id).innerText();
const has = (p, id, re) => p.waitForFunction(([i, r]) => new RegExp(r).test(document.querySelector(`[data-testid="${i}"]`)?.textContent ?? ""), [id, re]).then(() => true, () => false);

const STOCK = "**/api/v1/site/exam-stock";
const now = () => new Date().toISOString();
// Angka tetap supaya tampilannya bisa diuji. Hitungan yang sebenarnya dijaga backend/tests/test_exam_stock.py
const row = (room, packages, simulations = 4) => ({ room, packages, questions: { kanji: 210, vocabulary: 1240, grammar: 320, reading: 90, listening: 60 }, simulations, added: Array.from({ length: 30 }, (_, i) => (i % 4 ? 0 : 9)), new: [{ at: new Date(Date.now() - 12 * 60000).toISOString(), category: "grammar", count: 8 }] });
const stocked = (c, rows) => c.route(STOCK, (r) => r.fulfill({ json: { at: now(), rows: typeof rows === "function" ? rows() : rows } }));

// Tamu: melihat ruang yang sama, pintunya menuju pendaftaran
const guest = await context("id");
await stocked(guest, [row("n5", 38), row("jft", 6, 0)]);
const g = await open(guest, "/exam?type=jlpt&level=1");
ok((await g.locator("h1").count()) === 1 && (await has(g, "ticket-name", "^Simulasi JLPT N1$")), `tamu: ruang ujian dengan ujian yang dipilih (${await text(g, "ticket-name")}, ${await g.locator("h1").allInnerTexts()})`);
ok(/^\/register/.test(await g.getByTestId("setup-start").getAttribute("href")) && (await g.getByTestId("setup-start").count()) === 1, "tamu: satu pintu, menuju pendaftaran");
ok(!(await g.locator("[data-testid=exam-reminder], [data-testid=exam-sheet], [data-testid=exam-goal], [data-testid=exam-promo-guest], video").count()), "bagian halaman lama tidak ada lagi");
ok(await g.waitForFunction(() => ["net", "device", "full"].every((i) => document.querySelector(`[data-testid=check-${i}]`)?.dataset.good === "true")).then(() => true, () => false), "koneksi, perangkat, dan layar penuh dicek sungguhan");
ok((await g.getByTestId("check-sound").getAttribute("data-good")) === "null", "suara belum dianggap baik sebelum belnya diputar");
await g.getByTestId("exam-bell-test").click();
ok((await g.getByTestId("check-sound").getAttribute("data-good")) === "true", "bel diputar, suara dicentang");
await guest.route("**/api/v1/health", (r) => r.abort());
await g.getByTestId("check-again").click();
ok(await g.waitForFunction(() => document.querySelector("[data-testid=check-net]").dataset.good === "false").then(() => true, () => false), "server tidak menjawab: koneksi ditulis jujur");
await guest.unroute("**/api/v1/health");
for (let i = 0; i < 5; i++) {
  await g.getByTestId(`info-${i}`).click();
  ok((await g.getByTestId("room-info").innerText()).trim().length > 60, `persiapan ujian ${i + 1}: ${(await g.locator("[data-testid=room-info] h2").first().innerText())}`);
}
await g.getByTestId("info-close").click();
await g.getByTestId("exam-options").click();
await g.getByTestId("rules-source").click();
ok(/\/login|program/.test(await g.locator("[data-testid=rules-panel] a").first().getAttribute("href")), "tamu: paket soal perlu masuk, alasannya tertulis");

// Contoh soal per kelas dan Studio Choukai punya halamannya sendiri (docs/158)
await g.goto(`${B}/exam?tab=samples`);
for (const c of ["kanji", "grammar", "reading"]) {
  await g.getByTestId(`class-${c}`).click();
  await g.getByTestId("class-option-1").click();
  ok((await text(g, "class-feedback")).trim().length > 10, `contoh kelas ${c} memberi pembahasan`);
}
await g.getByTestId("studio-play").click();
ok(await g.waitForFunction(() => document.querySelector("[data-testid=studio-play]").dataset.playing === "true").then(() => true, () => false), "Studio Choukai memutar suara");
await g.getByTestId("studio-option-1").click();
ok(/\S/.test(await text(g, "studio-feedback")), "Studio Choukai memberi pembahasan");

// Page 2: hanya level dari server, angkanya berubah sendiri
const live = await context("id");
let more = 0;
await stocked(live, () => {
  const n3 = row("n3", 140);
  n3.questions.grammar += more;
  n3.added[29] += more;
  if (more) n3.new.unshift({ at: now(), category: "grammar", count: more });
  return [row("n5", 38), n3, row("jft", 6, 0)];
});
const p1 = await live.newPage();
await p1.clock.install();
await p1.goto(`${B}/exam`);
await p1.getByTestId("go-bank").click();
await p1.clock.runFor(1500);
ok(await p1.waitForFunction(() => document.querySelector("[data-testid=page-2]").getAttribute("aria-pressed") === "true").then(() => true, () => false), "tombol Page 2 membuka analitik di halaman yang sama");
await p1.getByTestId("stock-tab-n3").waitFor();
ok(!(await p1.getByTestId("stock-tab-n1").count()) && !(await p1.getByTestId("stock-official").count()), "tamu: hanya level yang dipilih, tanpa alat akun official");
const totalIs = (x) => p1.waitForFunction((v) => document.querySelector("[data-testid=stock-total]").textContent === v, x, { timeout: 8000 }).then(() => true, () => false);
ok(await totalIs("5.760"), "jumlah semua level, ditulis menurut bahasa situs");
more = 12;
await p1.clock.fastForward(31000);
ok(await totalIs("5.772"), "soal baru: angkanya berubah tanpa muat ulang");
ok(/N3 Grammar\s*\+12 soal, baru saja/.test(await p1.locator(".vk-news .is-new").innerText()), "soal baru tertulis di Baru masuk");
await p1.getByTestId("stock-tab-n3").click();
ok((await totalIs("1.932")) && /1\.240/.test(await text(p1, "stock-classes")), "memilih N3 mengubah angka dan grafiknya");
await p1.locator(".vk-chart").hover();
ok(/^\d\.\d{3} \d+ \w+/.test(await p1.locator(".vk-tip").innerText()), "menyorot grafik menampilkan jumlah dan tanggalnya");
await live.unroute(STOCK);
await live.route(STOCK, (r) => r.abort());
await p1.clock.fastForward(31000);
ok(await p1.locator("[data-testid=stock-live].is-lost").waitFor().then(() => true, () => false), "sambungan putus ditulis jujur, angkanya tetap tampil");
await live.close();
const bare = await context("id");
await stocked(bare, []);
const p2 = await open(bare, "/exam");
ok(await p2.locator(".vk-none").waitFor().then(() => true, () => false) && !(await p2.getByTestId("stock-total").count()), "belum ada level yang dipilih: ditulis jujur, tanpa angka");
await bare.close();

// Siswa
const mine = await context("id");
const api = async (m, p, data) => {
  const r = await mine.request[m](`${B}/api/v1${p}`, data ? { data } : undefined);
  if (!r.ok()) throw new Error(`${m} ${p}: ${r.status()} ${await r.text()}`);
  return r.json();
};
await api("post", "/auth/login", { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" });
const folder = await api("post", "/media/folders", { name: `N2 E2E ${Date.now()}`, jlpt_level: 2 });
for (const category of ["kanji", "vocabulary", "grammar", "reading"])
  await Promise.all([0, 1, 2].map((i) => api("post", "/questions", { category, stem_ja: `問題${category}${i}（　　）です。`, options: [1, 2, 3, 4].map((j) => ({ text_ja: `選択${i}-${j}` })), correct_position: 1, difficulty: 3, folder_id: folder.id })));

const page = await open(mine, "/mock-exam?level=2");
ok(new URL(page.url()).pathname === "/exam" && new URL(page.url()).searchParams.get("type") === "jlpt" && (await has(page, "ticket-name", "N2")), `alamat Mock Exam lama membuka ujian N2 (${page.url()})`);
await page.goto(`${B}/exam?tab=mock&type=class&category=grammar&level=2`);
ok((await page.getByTestId("pick-act-class").getAttribute("aria-pressed")) === "true" && (await has(page, "ticket-name", "Grammar N2")), "tautan ujian kelas mengisi pilihannya");
await page.goto(`${B}/exam?type=jft#pilih`);
ok(await has(page, "ticket-name", "JFT"), "tautan JFT");
ok(await page.evaluate(() => document.querySelector("#pilih").getBoundingClientRect().top >= 0), "/exam#pilih tidak tertutup baris atas");
await page.waitForLoadState("networkidle");
ok(/\S/.test(await text(page, "setup-note")), `JFT: siap atau keadaan kosong yang jujur (${await text(page, "setup-note")})`);

// Simulasi N3 dari pintu sampai hasil
await page.goto(`${B}/exam?type=jlpt&level=3`);
await page.locator("button[data-testid=setup-start]:not([disabled])").waitFor();
const minutes = parseInt(await text(page, "setup-minutes"));
ok(minutes > 0, `ruang ujian: ${await text(page, "setup-minutes")}, ${await text(page, "setup-got")}`);
await page.getByTestId("setup-start").click();
await page.waitForURL(/\/mock-exam\/session\//);
const sid = new URL(page.url()).pathname.split("/").pop();
await page.getByTestId("section-timer").waitFor();
await page.goto(`${B}/exam`);
await page.getByTestId("exam-open").waitFor();
if (OUT) await page.screenshot({ path: `${OUT}/belum-selesai-1440.png` });
ok(true, "ujian yang belum selesai bisa dilanjutkan");
let s = await api("get", `/practice/sessions/${sid}`);
ok(minutes === s.timer.sections.reduce((a, x) => a + x.limit_s, 0) / 60, `waktu di layar depan sama dengan ruang ujian (${minutes} menit)`);
await api("post", `/practice/sessions/${sid}/submit`, {});
await page.reload();
await page.getByTestId("setup-start").waitFor();
await page.waitForLoadState("networkidle");
await page.getByTestId("info-0").click();
for (const m of ["review", "random", "bookmark"]) ok(await page.getByTestId(`exam-quick-${m}`).isVisible(), `latihan cepat: ${m}`);
await page.getByTestId("exam-tab-results").click();
await page.getByTestId("result-row").first().waitFor();
ok(true, "riwayat ujian terbuka dari panel kiri");

// Ujian kelas tidak membocorkan kunci, kuis dimulai
await page.goto(`${B}/exam?type=class&category=grammar&level=2`);
await page.locator("button[data-testid=setup-start]:not([disabled])").click();
await page.waitForURL(/\/practice\/session\//);
await page.getByTestId("sim-question").locator("fieldset label").first().click();
await page.waitForTimeout(600);
ok(!(await page.locator(".sim-answers .is-key, .rx-pad .is-key").count()), "Ujian kelas tidak membocorkan kunci");
await page.goto(`${B}/exam?type=quiz&level=2`);
await page.locator("button[data-testid=setup-start]:not([disabled])").click();
await page.waitForURL(/\/practice\/session\//);
ok(true, "Kuis dimulai");

// Akun official memilih level untuk pengunjung
const saves = [];
let shown = [];
await mine.route("**/api/v1/admin/site/exam-stock", (r) => {
  if (r.request().method() === "PUT") saves.push((shown = r.request().postDataJSON().shown));
  return r.fulfill({ json: { at: now(), rows: [row("n5", 38), row("n3", 54), row("jft", 0, 0)], shown } });
});
await page.goto(`${B}/exam#analitik`);
await page.getByTestId("stock-n3").waitFor();
ok(await page.getByTestId("stock-save").isDisabled(), "Simpan mati sebelum ada perubahan");
await page.getByTestId("stock-n3").locator("input").check();
await page.getByTestId("stock-save").click();
await page.waitForFunction(() => document.querySelector("[data-testid=stock-save]").textContent === "Tersimpan");
ok(JSON.stringify(saves) === '[["n3"]]', "akun official memilih N3, lalu Tersimpan");
await page.close();

// Tampilan: tanpa geser samping, tanpa teks merah, tanpa tulisan yang keluar dari layar atau bertumpuk
const measure = (p) => p.evaluate(() => {
  const vis = (e) => e.offsetParent && !e.closest("svg, .sr-only") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const all = [...document.querySelectorAll("[data-testid=exam-room] *")].filter(vis);
  const stage = [...document.querySelectorAll(".vr-stage .vp")].map((e) => [e, e.getBoundingClientRect()]);
  const hit = [];
  for (let i = 0; i < stage.length; i++) for (let j = i + 1; j < stage.length; j++) {
    const [a, b] = [stage[i][1], stage[j][1]];
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.5) hit.push(`${stage[i][0].textContent} x ${stage[j][0].textContent}`);
  }
  return {
    over: document.documentElement.scrollWidth - innerWidth,
    out: all.filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).map((e) => e.textContent.slice(0, 20)),
    red: all.filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 150 && g < 90 && b < 90; }).map((e) => e.textContent.slice(0, 20)),
    small: innerWidth < 1200 ? [...document.querySelectorAll(".vn button:not(.v-sw), .vr-pages button")].filter((e) => e.offsetParent && e.offsetHeight < 40).map((e) => `${e.textContent.trim().slice(0, 20)} ${e.offsetHeight}`) : [],
    hit,
    dash: /—/.test(document.querySelector("[data-testid=exam-room]").innerText),
  };
});
const state = await mine.storageState();
await Promise.all(["id", "en", "ja"].map(async (l) => {
  const c = await context(l, { storageState: state });
  await stocked(c, ["n5", "n4", "n3", "n2", "n1", "jft"].map((x, i) => row(x, 38 + i * 30)));
  for (const [q, name] of l === "id" ? [["", "utama"], ["?tab=results", "riwayat"], ["?tab=settings", "preferensi"], ["?tab=samples", "contoh"]] : [["", "utama"]]) {
    const p = await open(c, `/exam${q}`);
    if (!q) await p.getByTestId("stock-total").waitFor();
    for (const w of [1920, 1440, 1280, 1200, 1024, 768, 390, 360]) {
      await p.setViewportSize({ width: w, height: 900 });
      await p.waitForTimeout(350);
      const m = q ? { over: await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) } : await measure(p);
      ok(m.over <= 0 && !m.red?.length && !m.out?.length && !m.small?.length && !m.hit?.length && !m.dash, `${l} /exam${q} ${w}px ${JSON.stringify(m)}`);
      if (OUT && [1920, 1440, 1200, 768, 390].includes(w)) await p.screenshot({ path: `${OUT}/${l}-${name}-${w}.png`, fullPage: true });
    }
    // Plafon sampai lantai selalu terlihat di layar pertama (docs/227)
    if (!q) ok(/bukan ujian resmi|not official exams|公式の試験ではなく/.test(await text(p, "not-official")), `${l} ${name}: tertulis bukan ujian resmi di bawah ruang`);
    if (!q) for (const [w, h] of [[1440, 900], [1440, 740], [1920, 950]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(350);
      const r = await p.evaluate(() => { scrollTo(0, 0); const b = document.querySelector(".vr-stage").getBoundingClientRect(); return { top: b.top, bottom: b.bottom, hall: document.querySelector(".vr-bar").getBoundingClientRect().bottom }; });
      const m = await measure(p);
      ok(r.top >= r.hall - 1 && r.bottom <= h + 1 && !m.hit.length && !m.out.length, `${l} ${w}x${h}: seluruh ruang dan plafonnya terlihat ${JSON.stringify([r, m.hit])}`);
    }
    await p.close();
  }
}));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
