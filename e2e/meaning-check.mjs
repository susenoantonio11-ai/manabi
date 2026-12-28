// Arti dari AI di Tambah Materi > Semua materi (docs/183): menyetujui, membetulkan, dan menyaring. Butuh akun admin dan arti AI di database. BASE_URL dan OUT opsional.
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
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch();

async function open(W, lang) {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 780 : 900 }, deviceScaleFactor: OUT ? 2 : 1, locale: "id-ID", timezoneId: "Asia/Jakarta", reducedMotion: "reduce", hasTouch: W < 700 });
  c.setDefaultTimeout(15000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } }, lang);
  ok((await c.request.post(`${API}/auth/login`, { data: { email: process.env.ADMIN || "demo@example.com", password: "DemoPass123!" } })).ok(), "masuk akun official");
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 200)}`));
  const tidy = async (n) => {
    await p.waitForTimeout(350);
    const m = await p.evaluate(findMessy, "[data-testid=meaning-desk]");
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(!m.length && wide <= 0, `${n} ${W} ${lang}: rapi ${m.join(" | ")} ${wide}`);
    if (OUT) await p.screenshot({ path: `${OUT}/${n}-${W}-${lang}.png` });
  };
  return { c, p, t: (x) => p.getByTestId(x), tidy };
}

async function looks(W, lang) {
  const { c, p, t, tidy } = await open(W, lang);
  await p.goto(`${B}/course/add-material?section=all`);
  await t("meaning-open").click();
  await t("meaning-row").first().waitFor();
  await tidy("arti");
  await t("meaning-kind-word").click(); await p.waitForTimeout(500); await tidy("kata");
  await c.close();
}

async function flow() {
  const { c, p, t } = await open(1440, "id");
  const get = async (q) => (await c.request.get(`${API}/admin/meanings${q}`)).json();
  await p.goto(`${B}/course/add-material?section=all&meaning=1`);
  const row = t("meaning-row"), left = async () => Number((await t("meaning-left").innerText()).replace(/\D/g, ""));
  await row.first().waitFor();
  const before = await left();
  ok(before === (await get("?lang=id")).langs.id && before > 60, `${before} arti Indonesia belum diperiksa, sama dengan server`);

  // Sudah benar
  const first = (await get("/items?lang=id&kind=kanji&show=open")).items.slice(0, 2);
  ok((await row.first().innerText()).includes(first[0].english), "arti Inggris tertulis di samping arti AI");
  await row.first().getByTestId("meaning-ok").click(); await t("meaning-note").waitFor();
  ok(await p.waitForFunction((n) => Number(document.querySelector("[data-testid=meaning-left]").textContent.replace(/\D/g, "")) === n, before - 1).then(() => true, () => false), "satu arti disetujui, hitungannya berkurang");

  // Dibetulkan
  const fixed = `${first[1].text} (uji)`;
  await row.first().getByTestId("meaning-text").fill(fixed);
  ok((await row.first().getByTestId("meaning-ok").innerText()) === "Simpan perbaikan", "tombolnya berganti menjadi Simpan perbaikan");
  await row.first().getByTestId("meaning-ok").click();
  await p.waitForFunction((n) => Number(document.querySelector("[data-testid=meaning-left]").textContent.replace(/\D/g, "")) === n, before - 2);
  const done = (await get(`/items?lang=id&kind=kanji&show=done&q=${encodeURIComponent(first[1].ja)}`)).items;
  ok(done.some((x) => x.text === fixed), "perbaikannya tersimpan di server");

  // Tulisan yang berubah sejak halaman dibuka tidak ditimpa
  const third = (await get("/items?lang=id&kind=kanji&show=open")).items[0];
  await c.request.post(`${API}/admin/meanings/check`, { data: { lang: "id", items: [{ kind: third.kind, ja: third.ja, reading: third.reading, was: third.text, text: `${third.text} (lain)` }] } });
  await row.first().getByTestId("meaning-ok").click();
  await p.getByText("1 arti tidak disimpan karena isinya berubah").waitFor(); ok(true, "arti yang sudah berubah tidak ditimpa");

  // Sekaligus, setelah ditanya
  await p.waitForTimeout(500);
  const now = await left(), rows = await row.count();
  await t("meaning-all").click(); await p.waitForTimeout(300); ok((await left()) === now, "sekaligus baru jalan setelah ditanya");
  await t("meaning-all-yes").click();
  await p.waitForFunction((n) => Number(document.querySelector("[data-testid=meaning-left]").textContent.replace(/\D/g, "")) === n, now - rows); ok(true, `${rows} arti disetujui sekaligus`);

  // Saringan
  await t("meaning-show-done").click(); await t("meaning-find").fill(first[1].ja); await p.waitForTimeout(900);
  ok((await row.first().getByTestId("meaning-text").inputValue()) === fixed && (await row.first().getByTestId("meaning-ok").isDisabled()), "yang sudah diperiksa bisa dicari lagi");
  await t("meaning-back").click(); await t("meaning-section").waitFor(); ok(!p.url().includes("meaning="), "kembali ke Semua materi");
  await c.close();
  const guest = await browser.newContext(); ok([401, 403].includes((await guest.request.get(`${API}/admin/meanings?lang=id`)).status()), "selain akun official ditolak server"); await guest.close();
}

const only = process.env.ONLY;
const jobs = { looks: async () => { for (const [w, l] of [[1440, "id"], [390, "id"], [360, "id"], [360, "en"], [360, "ja"], [1440, "ja"]]) await looks(w, l); }, flow };
for (const [k, run] of Object.entries(jobs)) if (!only || only === k) await run();
await browser.close();
console.log(failed ? `${failed} GAGAL` : "Semua lulus");
process.exit(failed ? 1 : 0);
