// E2E paket bernomor dan kunci berurutan di layar "Paket Soal" (docs/250): Persiapan per jenis soal, Simulasi satu paket utuh, paket berikutnya yang
// terkunci sampai paket sebelumnya selesai (juga lewat API), melanjutkan paket, campuran acak, tiga bahasa, dan tampilan sampai 360 px.
// Jalankan e2e/prep-packs-seed.py dulu (mengosongkan hasil siswa uji). BASE_URL, OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { OUT } = process.env;
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const errors = [];
const browser = await chromium.launch();
async function open(w, lang = "id", email = "paket@example.com") {
  const c = await browser.newContext({ viewport: { width: w, height: w > 1000 ? 900 : 780 }, locale: "id-ID", deviceScaleFactor: OUT ? 2 : 1 });
  c.setDefaultTimeout(20000);
  await c.request.post(`${B}/api/v1/auth/login`, { data: { email, password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`));
  const t = (x) => p.getByTestId(x);
  const post = async (path, data) => { const r = await c.request.post(`${B}/api/v1/practice${path}`, { data }); return { status: r.status(), body: await r.json() }; };
  const source = async (q) => { await p.goto(`${B}/exam?${q}&level=2&open=rules#pilih`); await t("rules-source").click(); await t("pack").first().waitFor(); await p.waitForTimeout(400); };
  const pack = (name) => p.locator(`[data-pack="${name}"]`);
  const neat = async (n) => {
    const bad = await p.evaluate(() => {
      const out = document.documentElement.scrollWidth > innerWidth ? ["geser samping"] : [];
      for (const e of document.querySelectorAll("[data-testid=rules-panel] :is(button, p, b, small, h4)")) if (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 2) out.push(`meluber ${e.textContent.slice(0, 24)}`);
      const r = [...document.querySelectorAll("[data-testid=pack]")].map((e) => e.getBoundingClientRect());
      r.forEach((a, i) => r.slice(i + 1).forEach((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1 && out.push("bertumpuk")));
      return [...new Set(out)].slice(0, 5);
    });
    ok(!bad.length, `${n} ${w} ${lang}: rapi ${bad.join(" | ")}`);
    if (OUT) await p.screenshot({ path: `${OUT}/${n}-${w}-${lang}.png` });
  };
  const save = async () => { await p.locator("[data-testid=rules-save]:not([disabled])").click(); await p.waitForFunction(() => document.querySelector("[data-testid=rules-save]").disabled); };
  const enter = async (to) => { await t("room-back").click(); await p.locator("[data-testid=setup-start]:not([disabled])").click(); await p.waitForURL(to); };
  const session = async (id) => (await c.request.get(`${B}/api/v1/practice/sessions/${id}`)).json();
  const solve = async (id, n) => { for (const i of (await session(id)).items.slice(0, n)) if (!i.answer) await c.request.post(`${B}/api/v1/practice/sessions/${id}/answers`, { data: { question_id: i.question_id, option_id: i.options[0].id } }); };
  return { c, p, t, post, source, pack, neat, save, enter, session, solve };
}
const PREP = { kind: "prep", level: 2, category: "grammar", source: "next", reveal: "each" };

// Persiapan: tab, kunci, mulai, lanjut, selesai
{
  const { c, p, t, post, source, pack, neat, save, enter, session, solve } = await open(1440);
  await source("type=prep&category=grammar");
  const names = await t("pack").evaluateAll((l) => l.map((e) => e.dataset.pack));
  ok(names.length >= 6 && names.every((n, i) => n === `BP.${String(i + 1).padStart(6, "0")}`), `paket grammar bernomor urut (${names.length} paket)`);
  ok(!/Simulasi/.test((await t("pack-panel").innerText())), "nama simulasi tidak dipakai di Persiapan");
  ok((await pack("BP.000001").getAttribute("aria-pressed")) === "true" && (await pack("BP.000002").getAttribute("aria-disabled")) === "true", "paket pertama terbuka, paket kedua terkunci");
  ok(/BP\.000002 terbuka setelah BP\.000001 selesai/.test(await t("pack-note").innerText()), "syarat bukanya tertulis");
  await pack("BP.000002").click({ force: true });
  ok((await pack("BP.000001").getAttribute("aria-pressed")) === "true" && (await t("rules-save").isDisabled()), "paket terkunci tidak bisa dipilih");
  const before = (await post("/setup/packages", PREP)).body;
  ok((await post("/setup/start", { ...PREP, source: "pick", package_ids: [before.packages[1].id] })).status === 409, "server menolak paket yang terkunci");
  ok(/Grammar N2 · BP\.000001/.test(await t("set-name").innerText()), "kartu memakai nama paketnya");
  await neat("persiapan");
  for (const [id, code] of [["pack-group-listening", "CK"], ["pack-group-reading", "DK"]]) {
    await t(id).click();
    await pack(`${code}.000001`).waitFor();
  }
  await neat("dokkai");
  await t("pack-group-gengo").click();
  await t("pack-cat-kanji").click();
  await pack("KJ.000001").waitFor();
  ok(true, "tab Gengo Chishiki, Dokkai, Choukai, dan Kanji membuka paketnya masing-masing");
  await t("rules-undo").click();
  await pack("BP.000001").waitFor();
  await t("rules-exam").click();
  ok((await t("pack-count").isVisible()) && !(await t("pick-amount-20").count()), "jumlah soal mengikuti paket");
  await t("rules-source").click();
  await enter(/\/exam\/study/);
  await t("study-question").waitFor();
  const id = new URL(p.url()).searchParams.get("s");
  ok((await session(id)).total_questions === before.packages[0].questions, "seluruh isi paket dibuka di Ruang Belajar");
  await solve(id, 7);
  await p.goto(`${B}/exam?type=prep&level=2&category=grammar`);
  await p.waitForFunction(() => /Lanjutkan/.test(document.querySelector("[data-testid=setup-start]")?.innerText));
  await source("type=prep&category=grammar");
  ok(/Lanjut 7\//.test(await pack("BP.000001").innerText()), "paket yang belum selesai menulis kemajuannya");
  await enter(/\/exam\/study/);
  ok(new URL(p.url()).searchParams.get("s") === id, "melanjutkan soal yang sama");
  await solve(id);
  await source("type=prep&category=grammar");
  ok(/Nilai/.test(await pack("BP.000001").innerText()) && (await pack("BP.000002").getAttribute("aria-pressed")) === "true", "selesai: paket kedua terbuka dan langsung terpilih");
  ok(/^1 dari/.test(await t("pack-done").innerText()), "hitungan paket selesai ikut berubah");
  await neat("satu-selesai");
  // Mengulang paket yang sudah selesai, lalu campuran acak
  await pack("BP.000001").click();
  await p.waitForFunction(() => /BP\.000001/.test(document.querySelector("[data-testid=set-name]").innerText));
  await t("setup-source-auto").click();
  await t("auto-panel").waitFor();
  await neat("campuran");
  await t("rules-exam").click();
  await t("pick-amount-10").click();
  await save();
  const mine = new Set((await session(id)).items.map((i) => i.question_id));
  await enter(/\/exam\/study/);
  await t("study-question").waitFor();
  const mix = await session(new URL(p.url()).searchParams.get("s"));
  ok(mix.total_questions === 10 && mix.items.every((i) => mine.has(i.question_id)), "campuran acak hanya dari paket yang sudah selesai");
  await c.close();
}
// Simulasi: satu paket utuh, berurutan
{
  const { c, p, t, source, pack, neat, enter, session } = await open(1440);
  await source("type=jlpt");
  ok((await t("pack").count()) === 2 && !(await t("pack-group-gengo").count()), "simulasi: daftar paket tanpa tab jenis soal");
  ok((await pack("Simulasi 0002").getAttribute("aria-disabled")) === "true", "Simulasi 0002 terkunci sebelum 0001 selesai");
  await neat("simulasi");
  await enter(/\/mock-exam\/session\//);
  await t("sim-question").waitFor();
  const s = await session(new URL(p.url()).pathname.split("/").pop());
  ok(s.total_questions === 57 && s.timer.sections.length >= 2, `simulasi dikerjakan utuh dengan semua bagiannya (${s.total_questions} soal)`);
  await c.close();
}
// Ponsel, tablet, dan bahasa lain
for (const [w, lang] of [[390, "id"], [360, "en"], [360, "id"], [820, "ja"]]) {
  const { c, source, neat } = await open(w, lang);
  await source("type=prep&category=grammar");
  await neat("persiapan");
  await source("type=jlpt");
  await neat("simulasi");
  await c.close();
}
// Akun official
{
  const { c, t, source } = await open(1440, "id", "demo@example.com");
  await source("type=prep&category=grammar");
  ok(!(await t("rules-panel").locator("[aria-disabled=true]").count()) && /Akun official/.test(await t("pack-note").innerText()), "akun official bisa membuka semua paket");
  await c.close();
}
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
