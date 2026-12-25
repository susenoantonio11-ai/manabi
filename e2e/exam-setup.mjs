// E2E menu Atur ujianmu (docs/130): kelima jenis ujian, jumlah menurut format resmi, undian dari banyak paket, pemilih paket, riwayat soal
// otomatis (buat baru atau lanjutkan), aturan main di dalam ruang ujian, kunci yang tidak bocor, dan tampilan sampai 360 px.
// Butuh akun demo lokal dan data dari e2e/exam-setup-seed.py. BASE_URL, OUT, ONLY=look|run opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { OUT, ONLY } = process.env;
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const errors = [];
const browser = await chromium.launch();
const login = await browser.newContext();
await login.request.post(`${B}/api/v1/auth/login`, { data: { email: "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
const storageState = await login.storageState();

/** Geser samping, tulisan yang keluar dari kotaknya, dan tulisan yang warnanya hampir sama dengan latarnya. */
const messy = (p, root) => p.evaluate((root) => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push(`geser ${document.documentElement.scrollWidth}`);
  const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const e of document.querySelectorAll(`${root} *`)) {
    if (e.closest("svg, .sr-only, [aria-hidden=true]") || !e.offsetParent || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const cs = getComputedStyle(e);
    const name = e.textContent.trim().slice(0, 24);
    if (cs.display !== "inline" && cs.overflowX === "visible" && e.scrollWidth > e.clientWidth + 2) out.push(`meluber ${name}`);
    let bg = e;
    while (bg && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(bg).backgroundColor)) bg = bg.parentElement;
    const [a, b] = [lum(cs.color), bg ? lum(getComputedStyle(bg).backgroundColor) : 1].sort((x, y) => y - x);
    if ((a + 0.05) / (b + 0.05) < 3 && !e.closest("[disabled]")) out.push(`tidak terbaca ${name}`);
  }
  return [...new Set(out)].slice(0, 6);
}, root);
async function open(w, lang) {
  const c = await browser.newContext({ viewport: { width: w, height: w > 1000 ? 900 : 780 }, locale: "id-ID", storageState });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`));
  const t = (x) => p.getByTestId(x);
  const look = async (n, root = "main") => { await p.mouse.move(0, 0); await p.waitForTimeout(400); const m = await messy(p, root); ok(!m.length, `${n} ${w} ${lang}: rapi ${m.join(" | ")}`); if (OUT) await p.screenshot({ path: `${OUT}/${n}-${w}-${lang}.png`, fullPage: true }); };
  const go = () => p.locator("[data-testid=setup-go]:visible:not([disabled])").first();
  const setup = async (q) => { await p.goto(`${B}/exam/setup?${q}`); await t("setup-plan").waitFor(); await go().waitFor(); };
  const session = async () => (await c.request.get(`${B}/api/v1/practice/sessions/${new URL(p.url()).searchParams.get("s") ?? new URL(p.url()).pathname.split("/").pop()}`)).json();
  const got = async () => Number((await p.getByTestId("setup-ticket").innerText()).match(/\n\s*(\d+)\s*\n/)?.[1]);
  return { c, p, t, look, go, setup, session, got };
}

async function pages(w, lang) {
  const { c, p, t, look, setup } = await open(w, lang);
  for (const kind of ["prep", "jlpt", "jft", "class", "quiz"]) {
    await setup(`type=${kind}&level=3`);
    await look(kind);
  }
  await setup("type=class&level=3&category=grammar");
  await t("setup-source-pick").click();
  await t("package-picker").waitFor();
  await t("package-number").first().click();
  await look("pilih-paket");
  await t("package-search").fill("3");
  await t("package-row").first().waitFor();
  await look("cari-paket");
  await t("setup-source-auto").click();
  await t("auto-old").click();
  await t("auto-history").waitFor();
  await look("riwayat");
  await c.close();
}

async function kelas() {
  const { c, p, t, go, setup, session, look } = await open(1440, "id");
  await setup("type=class&level=3&category=grammar");
  await t("setup-count-22").click().catch(() => {});
  await p.waitForTimeout(700);
  const packs = Number((await t("auto-mix").innerText()).match(/\d+/)[0]);
  ok(packs > 5, `ujian kelas: soal diundi dari ${packs} paket`);
  const mix = () => p.locator(".a-bars").innerText();
  const before = await mix();
  await t("auto-shuffle").click();
  await p.waitForFunction((b) => document.querySelector(".a-bars").innerText !== b, before);
  ok(true, "Acak ulang memberi susunan lain");
  await t("setup-aids-furigana").click();
  await t("setup-aids-dictionary").click();
  await t("setup-reveal-each").click();
  await p.waitForTimeout(700);
  await go().click();
  await p.waitForURL(/\/practice\/session\//);
  await t("sim-question").waitFor();
  let s = await session();
  ok(s.config.rules.reveal === "each" && s.items.every((i) => !i.revealed && !i.options.some((o) => "is_correct" in o && o.is_correct !== null)), "kunci tidak dikirim sebelum dijawab");
  ok(new Set(s.items.map((i) => i.source_title)).size > 5, "soal di ruang berasal dari banyak paket");
  await look("ruang-kelas");
  await t("sim-question").locator("fieldset label").nth(1).click();
  await p.waitForFunction(() => /勉強して/.test(document.querySelector("[data-testid=sim-question]").innerText) && document.querySelector("[data-testid=sim-question] .is-key, [data-testid=sim-question] .is-right, [data-testid=sim-question] .is-wrong, [data-testid=way-home]")).then(() => ok(true, "jawaban dibuka setelah soal dijawab"), () => ok(false, "jawaban dibuka setelah soal dijawab"));
  await look("ruang-kelas-dijawab");
  s = await session();
  ok(s.items.filter((i) => i.revealed).length === 1, "hanya soal yang dijawab yang terbuka");

  // Riwayat: tersimpan, lalu dilanjutkan
  const id = s.id;
  await setup("type=class&level=3&category=grammar");
  await t("auto-old").click();
  await t("history-set").first().waitFor();
  await go().click();
  await p.waitForURL(/\/practice\/session\//);
  ok((await session()).id === id, "riwayat: lanjut ke soal yang sama");
  await c.request.post(`${B}/api/v1/practice/sessions/${id}/submit`, { data: {} });
  await setup("type=class&level=3&category=grammar");
  await t("auto-old").click();
  await t("history-set").first().waitFor();
  await go().click();
  await p.waitForURL(/\/practice\/session\//);
  const again = await session();
  ok(again.id !== id && again.items.map((i) => i.question_id).join() === s.items.map((i) => i.question_id).join(), "riwayat: yang sudah selesai diulang dengan soal yang sama persis");
  await c.close();
}

async function jlpt(w) {
  const { c, p, t, go, setup, session, look } = await open(w, "id");
  await setup("type=jlpt&level=3");
  const counts = await p.locator("[data-testid^=setup-row-]").evaluateAll((e) => e.map((x) => Number(x.dataset.got)));
  ok(counts.join() === "35,38,28", `N3 penuh: jumlah per kertas sama dengan format resmi (${counts})`);
  await t("setup-scale-mini").click();
  await t("setup-reveal-part").click();
  await t("setup-aids-translation").click();
  await p.waitForTimeout(800);
  await go().click();
  await p.waitForURL(/\/mock-exam\/session\//);
  await t("sim-question").waitFor();
  await look("ruang-jlpt");
  const first = (await session()).items.filter((i) => i.section === "vocabulary" || i.category === "kanji" || i.category === "vocabulary");
  const sid = (await session()).id;
  for (const q of first) await c.request.post(`${B}/api/v1/practice/sessions/${sid}/answers`, { data: { question_id: q.question_id, option_id: q.options[1].id } });
  await c.request.post(`${B}/api/v1/practice/sessions/${sid}/next-section`, { data: {} });
  await p.reload();
  await t("sim-question").waitFor();
  const s = await session();
  ok(s.items.filter((i) => i.revealed).length === first.length, "kertas yang ditutup terbuka jawabannya, kertas lain tidak");
  const tab = p.getByRole("button", { name: /Lihat jawabannya/ }).first();
  if (await tab.isVisible()) {
    await tab.click();
    await look("ruang-jlpt-lihat");
    // Ponsel: lewat kertas yang sedang berjalan, komputer: lewat tombol di lembar jawaban
    if (await t("back-now").first().isVisible()) await t("back-now").first().click();
    else await t("part-strip").getByRole("button").nth(1).click();
    ok(await p.waitForFunction(() => !document.querySelector("[data-testid=sim-question] label.is-key")).then(() => true, () => false), "kembali ke kertas sekarang");
  } else ok(w < 1000, "pembahasan kertas sebelumnya bisa dibuka");
  await c.close();
}

async function jft() {
  const { c, p, t, go, setup, session, look } = await open(1440, "id");
  await setup("type=jft");
  const counts = await p.locator("[data-testid^=setup-row-]").evaluateAll((e) => e.map((x) => Number(x.dataset.got)));
  ok(counts.join() === "13,13,12,12", `JFT: jumlah per bagian ${counts}`);
  await t("setup-reveal-part").click();
  await p.waitForTimeout(700);
  await go().click();
  await p.waitForURL(/\/practice\/session\//);
  await t("sim-question").waitFor();
  await look("ruang-jft");
  await t("open-part").first().click();
  await t("open-part-go").click();
  await p.waitForFunction(() => !document.querySelector("[data-testid=open-part-go]"));
  await p.waitForTimeout(800);
  const s = await session();
  const n = s.items.filter((i) => i.revealed).length;
  ok(n > 0 && n < s.items.length, `JFT: jawaban satu bagian terbuka (${n} soal)`);
  await look("ruang-jft-terbuka");
  await c.close();
}

async function persiapan(w) {
  const { c, p, t, go, setup, look } = await open(w, "id");
  await setup("type=prep&level=3&category=vocabulary");
  await t("setup-aids-translation").click();
  await p.waitForTimeout(600);
  await go().click();
  await p.waitForURL(/\/exam\/study/);
  await t("study-question").waitFor();
  ok((await t("study-dict").count()) === 1 && !(await t("study-translate").count()), "Persiapan: Ruang Belajar memakai bantuan yang dipilih saja");
  await look("persiapan-ruang");
  await setup("type=prep&level=3");
  if (await t("setup-class-all").count()) await t("setup-class-all").click();
  await t("setup-reveal-end").click();
  await p.waitForTimeout(700);
  await go().click();
  await p.waitForURL(/\/practice\/session\//);
  await t("sim-question").waitFor();
  await look("persiapan-ujian");
  await c.close();
}

if (ONLY !== "run") await Promise.all([[1440, "id"], [390, "id"], [360, "en"], [820, "ja"]].map((x) => pages(...x)));
if (ONLY !== "look") for (const r of await Promise.allSettled([kelas(), jlpt(1440), jlpt(360), jft(), persiapan(1440), persiapan(360)])) if (r.status === "rejected") ok(false, String(r.reason).slice(0, 400));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
