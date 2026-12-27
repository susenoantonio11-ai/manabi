// E2E halaman promosi Smart Exam Room (docs/158): isi untuk tamu dan siswa, setiap tombol menuju tempat yang benar, tiga bahasa,
// dan 1920 sampai 360 px tanpa geser samping. Butuh akun admin lokal. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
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
const open = async (c, path = "/exam") => { const p = await c.newPage(); await p.goto(`${B}${path}`); await p.getByTestId("exam-ticket").or(p.getByTestId("exam-promo-guest")).first().waitFor(); return p; };
const shown = (p, id) => p.getByTestId(id).isVisible();
const pressed = (p, id) => p.waitForFunction((i) => document.querySelector(`[data-testid="${i}"]`)?.getAttribute("aria-pressed") === "true", id).then(() => true, () => false);

// Angka tetap supaya tampilannya bisa diuji. Hitungan yang sebenarnya dijaga backend/tests/test_exam_stock.py
const row = (room, packages, simulations = 4) => ({ room, packages, questions: { kanji: 210, vocabulary: 1240, grammar: 320, reading: 90, listening: 60 }, simulations, added: Array.from({ length: 30 }, (_, i) => (i % 4 ? 0 : 9)), new: [{ at: new Date(Date.now() - 12 * 60000).toISOString(), category: "grammar", count: 8 }] });
const STOCK = "**/api/v1/site/exam-stock";
const now = () => new Date().toISOString();
const stocked = (c, rows) => c.route(STOCK, (r) => r.fulfill({ json: { at: now(), rows: typeof rows === "function" ? rows() : rows } }));

// Tamu yang membuka menu melihat promosinya, bukan kartu ujian
const guest = await context("id");
await stocked(guest, [row("n5", 38), row("n3", 140), row("jft", 6, 0)]);
const g = await open(guest);
ok((await shown(g, "exam-promo-guest")) && !(await g.getByTestId("exam-ticket").count()), "tamu: halaman promosi, tanpa kartu ujian");
{
  // Pengingat hari ujian juga untuk pengunjung (user 2026-12-27 19:51 WIB), tanggalnya diingat di perangkat
  const p = await open(guest);
  const d = new Date(); d.setDate(d.getDate() + 30);
  ok(await p.evaluate(() => document.querySelector("[data-testid=exam-reminder]").getBoundingClientRect().top < document.querySelector("[data-testid=exam-promo-guest]").getBoundingClientRect().top), "tamu: pengingat hari ujian di atas promosi");
  const yellow = () => p.evaluate(() => getComputedStyle(document.querySelector("[data-testid=exam-reminder]")).backgroundColor === "rgb(255, 212, 94)");
  ok(await yellow(), "tamu: pengingat kuning walau tanggalnya belum diisi");
  await p.getByTestId("goal-date").fill(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  await p.getByTestId("goal-save").click();
  await p.getByTestId("goal-change").waitFor();
  await p.reload();
  await p.getByTestId("reminder-days").waitFor();
  ok(/30/.test(await p.getByTestId("reminder-text").innerText()), "tamu: tanggalnya masih ada setelah dimuat ulang");
  ok(await yellow(), "tamu: pengingat tetap kuning setelah tanggalnya diisi");
  await p.close();
}
ok((await g.locator("h1").count()) === 1, "satu judul utama");
ok(/^\/register/.test(await g.getByTestId("exam-sign-up").first().getAttribute("href")), "tamu: tombol utama menuju pendaftaran");
const ticket = await g.getByTestId("exam-promo-ticket").innerText();
ok(ticket.includes("受験番号") && ticket.includes("Manabi"), "kartu peserta bernama Manabi");

// Video ruang ujian: baru dimuat setelah diputar, dan lima bagiannya melompat ke detiknya
const film = g.locator(".exm-screen video");
ok((await film.evaluate((v) => v.preload)) === "none" && !(await film.evaluate((v) => v.controls)), "video belum dimuat sebelum diputar");
await g.getByTestId("exam-tour-play").click();
await g.waitForFunction(() => { const v = document.querySelector(".exm-screen video"); return v.currentTime > 0.3 && v.controls; });
ok(!(await g.getByTestId("exam-tour-play").count()), "video diputar, tombolnya hilang");
await g.getByTestId("exam-mark-2").click();
await g.waitForFunction(() => { const v = document.querySelector(".exm-screen video"); return !v.seeking && v.currentTime > 18; });
ok((await g.getByTestId("exam-mark-2").getAttribute("aria-current")) === "step", "bagian mendengar dibuka dari penandanya");
await film.evaluate((v) => v.pause());
for (const l of ["id", "en", "ja"]) {
  const v = await guest.request.get(`${B}/exam/promo/ruang-${l}.mp4`, { headers: { range: "bytes=0-99" } });
  ok(v.ok() && /video/.test(v.headers()["content-type"]), `video ${l} ada`);
}

// Papan ruang
await g.getByTestId("room-1").click();
ok(/165/.test(await g.getByTestId("room-1").innerText()) && /模擬試験　N1/.test(await g.getByTestId("room-notice").innerText()), "ruang N1 menampilkan jadwalnya");
await g.getByTestId("room-jft").click();
ok(/type=jft/.test(await g.getByTestId("room-open").getAttribute("href")), "ruang JFT membuka kartu JFT");
await g.getByTestId("room-4").click();
await g.getByTestId("room-open").click();
await g.getByTestId("exam-ticket").waitFor();
ok(await pressed(g, "pick-level-4"), "Buka kartu ujian ini memilih N4");
for (const id of ["prep", "quiz", "class"]) {
  const p = await open(guest);
  await p.getByTestId(`promo-way-${id}`).click();
  await p.getByTestId("exam-ticket").waitFor();
  ok(await pressed(p, `pick-act-${id}`), `${id} membuka pilihannya`);
  await p.close();
}

// Dasbor bank soal: hanya level dari server, angkanya berubah sendiri, dan tidak tampil sama sekali bila belum ada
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
await p1.getByTestId("stock-tab-n3").waitFor();
ok(!(await p1.getByTestId("stock-tab-n1").count()) && !(await p1.getByTestId("stock-official").count()), "tamu: hanya level yang dipilih, tanpa alat akun official");
const totalIs = (x) => p1.waitForFunction((v) => document.querySelector("[data-testid=stock-total]").textContent === v, x, { timeout: 8000 }).then(() => true, () => false);
ok(await totalIs("5.760"), "jumlah semua level, ditulis menurut bahasa situs");
more = 12;
await p1.clock.fastForward(31000);
ok(await totalIs("5.772"), "soal baru: angkanya berubah tanpa muat ulang");
ok(/N3 Grammar\s*\+12 soal, baru saja/.test(await p1.locator(".exm-news .is-new").innerText()), "soal baru tertulis di Baru masuk");
await p1.getByTestId("stock-tab-n3").click();
ok((await totalIs("1.932")) && /1\.240/.test(await p1.getByTestId("stock-classes").innerText()), "memilih N3 mengubah angka dan grafiknya");
await p1.locator(".exm-chart").scrollIntoViewIfNeeded();
await p1.locator(".exm-chart").hover();
ok(/^\d\.\d{3} \d+ \w+/.test(await p1.locator(".exm-tip").innerText()), "menyorot grafik menampilkan jumlah dan tanggalnya");
await live.unroute(STOCK);
await live.route(STOCK, (r) => r.abort());
await p1.clock.fastForward(31000);
ok(await p1.getByTestId("stock-live").getByText("Sambungan terputus.").waitFor().then(() => true, () => false), "sambungan putus ditulis jujur, angkanya tetap tampil");
await live.close();
const bare = await context("id");
await stocked(bare, []);
const p2 = await open(bare);
await p2.waitForTimeout(800);
ok(!(await p2.getByTestId("exam-stock").count()), "belum ada level yang dipilih: bagiannya tidak tampil");
await bare.close();

// Setelah masuk: hanya kartu ujian, lembar jawaban, dan tujuan. Analitik dan promosinya hanya untuk pengunjung
const mine = await context("id");
const login = await mine.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
ok(login.ok(), "masuk");
const saves = [];
let mineShown = [];
await mine.route("**/api/v1/admin/site/exam-stock", (r) => {
  if (r.request().method() === "PUT") saves.push((mineShown = r.request().postDataJSON().shown));
  return r.fulfill({ json: { at: now(), rows: [row("n5", 38), row("n3", 54), row("jft", 0, 0)], shown: mineShown } });
});
const m = await open(mine);
await m.getByTestId("exam-sheet").waitFor();
ok(!(await m.getByTestId("exam-promo-guest").count()) && !(await m.getByTestId("exam-stock").count()) && !(await m.locator(".exm-tour").count()), "setelah masuk: tanpa analitik bank soal dan tanpa promosi");
await m.getByTestId("sheet-path").waitFor();
const tall = await m.evaluate(() => ["exam-pick", "exam-sheet", "exam-goal"].map((i) => document.querySelector(`[data-testid="${i}"]`).closest("section")).map((e) => [e.offsetHeight, parseFloat(getComputedStyle(e.querySelector("h2")).fontSize)]));
ok(tall.every(([h, f], i) => h <= [600, 800, 470][i] && f <= 28), `tampilan siswa 35 sampai 40 persen lebih kecil ${JSON.stringify(tall)}`);
const linked = await open(mine, "/exam?type=quiz&level=3");
await linked.getByTestId("exam-ticket").waitFor();
ok(await linked.evaluate(() => document.querySelector("#pilih").getBoundingClientRect().top < 400), "tautan ke satu ujian: kartunya tepat di bawah pengingat hari ujian");
await linked.goto(`${B}/exam#pilih`);
await linked.waitForFunction(() => { const r = document.querySelector("#pilih")?.getBoundingClientRect(); return r && r.top >= 0 && r.top < 200; }).then(() => ok(true, "/exam#pilih langsung ke kartunya"), () => ok(false, "/exam#pilih langsung ke kartunya"));
await linked.close();
ok((await m.getByTestId("setup-start").count()) === 1, "hanya satu tombol masuk ruang ujian");
ok(await m.getByTestId("stock-save").isDisabled(), "Simpan mati sebelum ada perubahan");
await m.getByTestId("stock-n3").locator("input").check();
await m.getByTestId("stock-save").click();
await m.waitForFunction(() => document.querySelector("[data-testid=stock-save]").textContent === "Tersimpan");
ok(JSON.stringify(saves) === '[["n3"]]', "akun official memilih N3, lalu Tersimpan");
await m.getByTestId("exam-tab-samples").click();
await m.getByTestId("studio-play").waitFor();
ok(true, "contoh soal dan Studio Choukai terbuka dari menu alat");

// Tiga bahasa dan lebar layar: tanpa geser samping, gambar utuh, tanpa teks merah
const measure = async (p) => {
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
  await p.waitForFunction(() => [...document.images].filter((i) => i.offsetParent).every((i) => i.complete)).catch(() => {});
  return p.evaluate(() => ({
    over: document.documentElement.scrollWidth - innerWidth,
    broken: [...document.images].filter((i) => i.offsetParent && !i.naturalWidth).map((i) => i.src),
    red: [...document.querySelectorAll(":is(.exm, .smr) *")].filter((e) => !e.closest("svg") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 150 && g < 90 && b < 90; }).map((e) => e.textContent.slice(0, 20)),
    dash: [...document.querySelectorAll(":is(.exm, .smr)")].some((e) => /—/.test(e.innerText)),
  }));
};
const state = await mine.storageState();
for (const [who, more] of [["tamu", {}], ["siswa", { storageState: state }]])
  await Promise.all(["id", "en", "ja"].map(async (l) => {
    const c = await context(l, more);
    await stocked(c, ["n5", "n4", "n3", "n2", "n1", "jft"].map((x, i) => row(x, 38 + i * 30)));
    const p = await open(c);
    for (const w of [1920, 1440, 1024, 768, 390, 360]) {
      await p.setViewportSize({ width: w, height: w < 500 ? 780 : 900 });
      const r = await measure(p);
      ok(r.over <= 0 && !r.broken.length && !r.red.length && !r.dash, `${who} ${l} ${w}px ${JSON.stringify(r)}`);
      if (OUT) await p.screenshot({ path: `${OUT}/${who}-${l}-${w}.png`, fullPage: true });
    }
    await c.close();
  }));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
