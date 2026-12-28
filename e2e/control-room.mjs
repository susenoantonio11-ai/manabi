// Ruang kendali akun official (docs/172): papan jalur, sakelar, siswa, akun, dan mode lihat sebagai siswa. Komputer, ponsel 390 dan 360, tiga bahasa.
// Siapkan dulu: cd backend && python -m scripts.e2e_my_learning && python -m scripts.e2e_control_room. BASE_URL dan OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { messy as findMessy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const API = `${B}/api/v1`;
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
const PASSWORD = "DemoPass123!", OFFICIAL = "rk-official@example.com", UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1";
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch();

async function open(W, lang, who = OFFICIAL) {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, locale: "id-ID", timezoneId: "Asia/Jakarta", reducedMotion: "reduce", hasTouch: W < 700 });
  c.setDefaultTimeout(15000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } }, lang);
  const r = await c.request.post(`${API}/auth/login`, { data: { email: who, password: PASSWORD } });
  ok(r.ok(), `masuk ${who}`);
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 200)}`));
  const shot = async (n, full = true) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png`, fullPage: full }); };
  const tidy = async (n) => { await p.waitForTimeout(350); const m = await p.evaluate(findMessy, ".rk"); ok(!m.length, `${n} ${W} ${lang}: rapi ${m.join(" | ")}`); await shot(n); };
  return { c, p, t: (x) => p.getByTestId(x), tidy, shot };
}
const ready = async (p) => { await p.goto(`${B}/ruang-kendali`); for (const x of ["rk-questions-review", "rk-save", "rk-shown", "rk-heygen"]) await p.getByTestId(x).waitFor(); await p.waitForFunction(() => document.querySelector("[data-testid=rk-waiting]")?.dataset.total); };

async function looks(W, lang) {
  const { c, p, t, tidy } = await open(W, lang);
  await ready(p); await tidy("ruang");
  const phone = W < 821;
  for (const x of ["questions-reported", "videos-review", "explanations-missing", "students-learning", "materials-live"]) {
    await t(`rk-${x}`).click();
    ok(await t(phone ? "rk-panel-phone" : "rk-panel").isVisible(), `${W} ${lang}: ${x} membuka isinya`);
  }
  await t("rk-videos-review").click();
  for (const x of ["profile", "password", "devices"]) { await t(`rk-open-${x}`).click(); if (x === "devices") await t("rk-devices").waitFor(); if (x === "profile") await t("rk-email").fill("baru@example.com"); await tidy(`akun-${x}`); }
  await c.close();
}

async function flow() {
  const { c, p, t, shot } = await open(1440, "id");
  await p.goto(B); await t("lp-profile").click(); await shot("menu", false); await t("lp-control-room").click(); await t("control-room").waitFor(); ok(true, "menu profil membuka ruang kendali");
  await ready(p);
  const board = await (await c.request.get(`${API}/admin/control-room`)).json();
  const due = board.lines.flatMap((l) => l.stations).filter((s) => s.waiting).reduce((n, s) => n + s.count, 0);
  ok(Number(await t("rk-waiting").getAttribute("data-total")) === due && due > 0, `judul menghitung ${due} hal yang menunggu`);
  await t("rk-questions-review").click(); ok(/3 belum terbit, 1 sudah/.test(await t("rk-panel").innerText()), "soal yang belum dan sudah diperiksa tertulis");
  await t("rk-panel").getByTestId("rk-go").click(); await p.waitForURL(/section=quiz&quiz=/); ok(true, "tombolnya membuka kuis yang menunggu");
  await ready(p);

  // Sakelar: baru tersimpan setelah ditekan Simpan, dan benar-benar berubah di server
  const state = async () => (await c.request.get(`${API}/admin/control-room/switches`)).json();
  ok(await t("rk-save").isDisabled(), "tombol simpan mati selama belum ada perubahan");
  await t("rk-bg-white").click(); await t("rk-level-n5").click(); await t("rk-sw-tips").click(); await t("rk-sw-subtitles").click(); await t("rk-cost-subtitles").waitFor();
  ok(/4/.test(await t("rk-save").innerText()) && (await state()).background === "warm", "perubahan dihitung dan belum tersimpan");
  await t("rk-sw-subtitles").click(); await shot("sakelar", false);
  await t("rk-save").click(); await p.waitForFunction(() => /Tersimpan/.test(document.querySelector("[data-testid=rk-save]").textContent));
  const now = await state(); ok(now.background === "white" && now.levels.join() === "n5" && !now.tips && !now.subtitles, "sakelar tersimpan di server");
  await p.route("**/admin/site/landing-theme", (r) => r.fulfill({ status: 500, body: "{}" }));
  await t("rk-bg-warm").click(); await t("rk-sw-tips").click(); await t("rk-save").click(); await p.getByText("Belum tersimpan: Warna dasar beranda").waitFor();
  ok(/1/.test(await t("rk-save").innerText()) && (await state()).tips, "yang gagal ditulis jujur, yang lain tetap tersimpan");
  await p.unroute("**/admin/site/landing-theme"); await t("rk-save").click(); await p.waitForFunction(() => /Tersimpan/.test(document.querySelector("[data-testid=rk-save]").textContent));

  // Siswa
  const names = () => t("rk-student").locator("th").allInnerTexts();
  await t("rk-filter-idle").click(); ok((await names()).join() === "Nguyen Thi Lan", "saringan tidak belajar 7 hari");
  await t("rk-filter-none").click(); ok((await names()).includes("Dimas Pratama") && !(await names()).includes("Rani Amelia"), "saringan belum pilih program");
  await t("rk-filter-all").click(); await t("rk-find").fill("test-0004"); ok((await names()).join() === "Rani Amelia", "mencari dengan ID Siswa");
  await t("rk-student").getByRole("link").last().click(); await t("att-table").waitFor(); ok(/Rani Amelia/.test(await t("att-sum").innerText()), "absensi langsung terbuka di siswa itu");

  // Akun: perangkat, nama, kata sandi
  const other = await browser.newContext({ userAgent: UA }); await other.request.post(`${API}/auth/login`, { data: { email: OFFICIAL, password: PASSWORD } });
  await ready(p); await t("rk-open-devices").click(); await t("rk-devices").waitFor();
  ok(/Safari di iPhone/.test(await t("rk-devices").innerText()) && /Perangkat ini/.test(await t("rk-device").first().innerText()), "perangkat lain dan perangkat ini terlihat");
  await t("rk-device").filter({ hasText: "iPhone" }).getByTestId("rk-out").click(); await p.waitForFunction(() => !/iPhone/.test(document.querySelector("[data-testid=rk-devices]").textContent));
  ok((await other.request.post(`${API}/auth/refresh`)).status() === 401 && (await c.request.post(`${API}/auth/refresh`)).ok(), "hanya perangkat itu yang keluar"); await other.close();
  await t("rk-open-profile").click(); await t("rk-name").fill("Antonio S."); await t("rk-submit").click(); await p.locator(".rk-who").getByText("Antonio S.").waitFor(); ok(true, "nama berganti di halaman");
  await t("rk-open-password").click(); await t("rk-current").fill("salah-sekali"); await t("rk-fresh").fill("SandiBaru2027"); await t("rk-submit").click(); await p.getByText("Kata sandinya salah.").waitFor();
  await t("rk-current").fill(PASSWORD); await t("rk-submit").click(); await p.waitForFunction(() => /Tersimpan/.test(document.querySelector("[data-testid=rk-submit]").textContent));
  ok((await c.request.post(`${API}/auth/password`, { data: { current: "SandiBaru2027", new: PASSWORD } })).ok(), "kata sandi berganti");

  // Lihat sebagai siswa
  await t("rk-view").click(); await t("view-bar").waitFor(); await shot("sebagai-siswa", false);
  await t("lp-profile").click(); ok(!(await t("lp-control-room").count()) && !(await t("lp-admin-tools").count()), "menu akun official tidak terlihat"); await p.keyboard.press("Escape");
  ok((await c.request.get(`${API}/admin/control-room`)).status() === 403, "server juga menolak alat admin");
  await p.goto(`${B}/my-learning`); await t("report-open").waitFor(); await p.goto(`${B}/ruang-kendali`); await t("access-denied").waitFor(); ok(true, "My Learning terbuka, ruang kendali tertutup");
  await p.goto(`${B}/kanji/learn`); await p.waitForTimeout(1500); await shot("kelas-sebagai-siswa", false);
  await t("view-back").click(); await t("control-room").waitFor(); ok(!(await t("view-bar").count()), "kembali menjadi akun official");
  await c.close();
}

async function phoneView() {
  const { c, p, t, shot } = await open(360, "id");
  await c.request.post(`${API}/auth/view`, { data: { on: true } }); await p.goto(B); await t("view-bar").waitFor(); await p.waitForTimeout(500);
  const [bar, chat] = await p.evaluate(() => [document.querySelector(".mnb-view-bar"), document.querySelector("[data-testid^=sensei-float], .sf-btn")].map((e) => { const b = e?.getBoundingClientRect(); return b && [b.left, b.right]; }));
  ok(bar[0] >= 0 && bar[1] <= 360 && (!chat || bar[1] <= chat[0]), `penanda muat di ponsel dan tidak menutupi chat ${bar} ${chat}`); await shot("sebagai-siswa", false);
  await c.close();
  const s = await open(1440, "id", "rk-dimas@example.com"); await s.p.goto(`${B}/ruang-kendali`); await s.t("access-denied").waitFor(); ok(true, "siswa tidak bisa membuka ruang kendali"); await s.c.close();
}

// Setiap keterangan membuka halaman asalnya, tepat di bagiannya (docs/183)
async function links(W) {
  const { c, p, t } = await open(W, "id");
  await ready(p); await p.waitForTimeout(800);
  const panel = t(W < 821 ? "rk-panel-phone" : "rk-panel"), found = new Set();
  const take = async (sel) => (await p.locator(sel).evaluateAll((all) => all.map((a) => a.getAttribute("href")))).forEach((x) => found.add(x));
  for (const id of await p.locator(".rk-stops button").evaluateAll((all) => all.map((x) => x.dataset.testid))) {
    await t(id).click();
    const dead = await panel.locator("li").evaluateAll((all) => all.filter((x) => !x.querySelector("a[href], button")).map((x) => x.textContent));
    ok(!dead.length, `${W} ${id}: semua keterangannya bisa dibuka ${dead}`); await take("[data-testid^=rk-panel] a[href]");
  }
  const rows = await p.locator(".rk-row:not(:has([data-testid^=rk-open]))").evaluateAll((all) => all.filter((x) => !x.matches("a[href]") && !x.querySelector("a[href]")).map((x) => x.textContent));
  ok(!rows.length, `${W}: sakelar dan ruang mesin semuanya punya tautan ${rows}`); await take("a.rk-row, .rk-row > a");
  ok((await t("rk-student").filter({ hasText: "Rani Amelia" }).locator("th a").getAttribute("href")).endsWith("#absensi"), "nama siswa membuka absensinya"); await take(".rk-students th a >> nth=0");
  await t("rk-students-learning").click(); await panel.locator("li button").first().click();
  ok((await t("rk-filter-day").getAttribute("aria-pressed")) === "true", "yang belajar 24 jam terakhir membuka daftarnya");
  await t("rk-filter-all").click(); await t("rk-students-noprogram").click();
  if (await panel.locator("li button").count()) { await panel.locator("li button").first().click(); const name = await t("rk-find").inputValue(); ok(name && (await t("rk-student").first().innerText()).includes(name), `keterangan siswa membuka barisnya: ${name}`); }
  const pages = [...found], lost = [];
  await Promise.all([0, 1, 2].map(async (n) => {
    const q = await c.newPage();
    for (const href of pages.filter((_, i) => i % 3 === n)) {
      await q.goto("about:blank"); const res = await q.goto(B + href), id = href.split("#")[1];
      const at = !id || (await q.waitForFunction((x) => { const el = document.getElementById(x); if (!el) return false; const top = el.getBoundingClientRect().top; return top > -5 && top < innerHeight * 0.75; }, id, { timeout: 12000 }).then(() => true, () => false));
      if (res.status() >= 400 || !at || (await q.getByTestId("access-denied").count())) lost.push(href);
    }
    await q.close();
  }));
  ok(pages.length > 12 && !lost.length, `${W}: ${pages.length} tautan sampai di bagiannya ${lost.join(" | ")}`);
  await c.close();
}

const only = process.env.ONLY;
const jobs = { looks: async () => { for (const [w, l] of [[1440, "id"], [390, "id"], [360, "en"], [360, "ja"], [1024, "en"], [1440, "ja"]]) await looks(w, l); }, flow, phone: phoneView, links: async () => { await links(1440); await links(360); } };
for (const [k, run] of Object.entries(jobs)) if (!only || only === k) await run();
await browser.close();
console.log(failed ? `${failed} GAGAL` : "Semua lulus");
process.exit(failed ? 1 : 0);
