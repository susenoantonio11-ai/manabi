// E2E terbit per kategori saat meninjau paket simulasi (docs/251): Dokkai dan Choukai ke Persiapan, nomor paket dari server, simulasinya tetap
// tertutup untuk siswa, ditarik lagi, lalu terbit lengkap, sampai 360 px. Jalankan e2e/prep-packs-seed.py dulu. BASE_URL, OUT opsional.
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
const NAME = "JLPT.N2.Simulasi.0002";
const browser = await chromium.launch();
async function login(email, w = 1440) {
  const c = await browser.newContext({ viewport: { width: w, height: w > 1000 ? 900 : 780 }, locale: "id-ID", deviceScaleFactor: OUT ? 2 : 1 });
  c.setDefaultTimeout(20000);
  await c.request.post(`${B}/api/v1/auth/login`, { data: { email, password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  await c.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  return c;
}
const student = await login("paket@example.com");
const titles = async (b) => (await (await student.request.post(`${B}/api/v1/practice/setup/packages`, { data: { level: 2, source: "next", reveal: "each", ...b } })).json()).packages.map((x) => x.title);
const has = async (category, n) => (await titles({ kind: "prep", category })).includes(n);
const sims = () => titles({ kind: "jlpt" });

const admin = await login("demo@example.com");
const list = await (await admin.request.get(`${B}/api/v1/admin/exam-packs`)).json();
const { record_id: id } = list.find((x) => x.name === NAME);
const url = `${B}/course/add-material?section=all&pack=${id}`;
await admin.request.put(`${B}/api/v1/admin/exam-packs/${id}/published`, { data: { published: false } });
ok(!(await sims()).includes("Simulasi 0002"), "paket yang ditinjau tidak terlihat siswa");
{
  const p = await admin.newPage();
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e}`));
  const t = (x) => p.getByTestId(x);
  await p.goto(url);
  await t("pack-parts").waitFor();
  ok((await t("pack-parts").locator("li").count()) === 5 && /Belum terbit/.test(await t("pack-part-row-reading").innerText()), "lima kategori, belum ada yang terbit");
  const got = {};
  for (const cat of ["reading", "listening"]) {
    await t(`pack-part-send-${cat}`).click();
    await t(`pack-part-send-${cat}-yes`).click();
    await t(`pack-part-pull-${cat}`).waitFor();
    await p.waitForFunction((c) => /\d{6}/.test(document.querySelector(`[data-testid=pack-part-row-${c}]`).innerText), cat);
    got[cat] = (await t(`pack-part-row-${cat}`).innerText()).match(/[A-Z]{2}\.\d{6}/)[0];
    ok(got[cat].startsWith(cat === "reading" ? "DK." : "CK.") && (await has(cat, got[cat])), `${cat} terbit sebagai ${got[cat]} dan siswa melihatnya di Persiapan`);
  }
  ok(!(await has("grammar", "BP.999999")) && !(await sims()).includes("Simulasi 0002"), "simulasinya belum terbuka");
  ok(/Sebagian sudah terbit/.test(await t("pack-desk").innerText()), "keadaannya tertulis");
  await p.goto(`${B}/course/add-material?section=all`);
  await t("exam-packs-list").waitFor();
  await p.getByText("Terbit di Persiapan:").first().waitFor();
  ok(/Reading|Dokkai/.test(await p.getByText("Terbit di Persiapan:").first().innerText()), "daftar paket menulis kategori yang terbit");
  for (const w of [1440, 390, 360]) {
    await p.setViewportSize({ width: w, height: w > 1000 ? 900 : 780 });
    await p.goto(url);
    await p.waitForFunction(() => /\d{6}/.test(document.querySelector("[data-testid=pack-part-row-listening]")?.innerText ?? ""));
    const bad = await p.evaluate(() => [document.documentElement.scrollWidth > innerWidth && "geser samping", ...[...document.querySelectorAll("[data-testid=pack-parts] :is(b, span, button, p)")].filter((e) => getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent.slice(0, 30))].filter(Boolean));
    ok(!bad.length, `${w}px rapi ${bad.join(" | ")}`);
    if (OUT) { await t("pack-parts").scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/terbit-per-kategori-${w}.png` }); }
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await t("pack-part-pull-listening").click();
  await t("pack-part-pull-listening-yes").click();
  await t("pack-part-send-listening").waitFor();
  ok(!(await has("listening", got.listening)) && (await has("reading", got.reading)), "satu kategori bisa ditarik lagi");
  await t("pack-publish").click();
  await t("pack-publish-yes").click();
  await t("pack-pull").waitFor();
  await p.waitForFunction((n) => document.querySelector("[data-testid=pack-part-row-listening]").innerText.includes(n), got.listening);
  ok((await sims()).includes("Simulasi 0002") && (await has("listening", got.listening)) && (await has("reading", got.reading)), "terbit lengkap: simulasinya terbuka dan nomornya tetap");
}
ok(!errors.length, `tanpa galat halaman ${errors.slice(0, 3).join(" | ")}`);
await browser.close();
if (failed) { console.log(`${failed} gagal`); process.exit(1); }
console.log("Semua lulus");
