// E2E penjelasan jawaban (docs/134): hitung yang belum ada -> AI menulis draf -> siswa belum melihatnya -> ubah, tulis lagi,
// setujui satu dan sekaligus -> siswa melihatnya, lalu ponsel 390 serta 360 px. Akun siswa ditolak.
// Backend perlu AI_PROVIDER=mock dan soal contoh (scripts.seed) yang belum punya penjelasan. E2E_EMAIL = akun admin.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const SHOTS = process.env.SHOTS_DIR || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const shot = (p, name) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) : null);
const id = (x) => `[data-testid=${x}]`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

await page.goto(`${B}/course/add-material?section=all`);
await page.waitForSelector(id("why-open"));
await shot(page, "1-semua-materi");
await page.click(id("why-open"));
await page.waitForSelector(id("why-table"));
const missing = async () => Number(await page.locator(id("why-missing")).innerText());
const all = await missing();
ok(all > 4, `${all} soal belum punya penjelasan`);
// Kotak kelas memilih dan melepas pilihan
const box = page.locator("[data-testid=why-table] button.is-few").first();
ok(await box.isVisible(), "ada soal yang punya level (beri level pada folder soal contohnya bila gagal)");
await box.click();
ok((await missing()) < all && (await box.getAttribute("aria-pressed")) === "true", "satu kotak membatasi kelasnya");
await box.click();
ok((await missing()) === all, "diklik lagi kembali ke semua kelas");

await page.click(id("why-count-25"));
await page.click(id("why-write"));
await page.waitForSelector("[data-testid=why-desk][data-working='0'] [data-testid=why-q-1]", { timeout: 60000 });
await shot(page, "2-tinjau-draf");
ok((await missing()) === all, "draf belum dihitung sebagai penjelasan");

/** Yang dilihat siswa: satu soal yang sudah dijawab, langsung dari API latihan. */
const seen = (ids) => page.evaluate(async (question_ids) => {
  const csrf = decodeURIComponent(document.cookie.match(/csrf[^=]*=([^;]+)/)?.[1] ?? "");
  const call = async (path, method = "GET", body) => {
    const r = await fetch(`/api/v1${path}`, { method, credentials: "same-origin", headers: { "content-type": "application/json", "x-csrf-token": csrf }, body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error(`${path} ${r.status} ${await r.text()}`);
    return r.json();
  };
  const s = await call("/practice/sessions", "POST", { mode: "learning", count: question_ids.length, filters: { question_ids } });
  for (const i of s.items) await call(`/practice/sessions/${s.id}/answers`, "POST", { question_id: i.question_id, option_id: i.options[0].id });
  return (await call(`/practice/sessions/${s.id}`)).items.map((i) => i.explanation ?? null);
}, ids);
const drafts = await page.evaluate(async () => (await (await fetch("/api/v1/admin/explanations/drafts?limit=100", { credentials: "same-origin" })).json()));
const first = drafts.items[0].question_id;
ok((await seen([first]))[0] === null, "siswa belum melihat draf");

// Ubah satu draf: soal dan kuncinya tidak bisa diubah dari sini
await page.click(id("why-q-1-edit"));
ok((await page.locator(id("why-q-1-stem")).count()) === 0 && (await page.locator(id("why-q-1-option-1")).getAttribute("readonly")) !== null, "hanya penjelasannya yang bisa diubah");
await page.fill(id("why-q-1-why"), "Sudah dibaca dan diubah guru.");
await shot(page, "3-ubah-draf");
await page.click(id("why-q-1-save"));
await page.waitForSelector(id("why-q-1-edit"));
await page.click(id("why-q-1-approve"));
await page.waitForSelector(id("why-note"));
ok((await seen([first]))[0] === "Sudah dibaca dan diubah guru.", "setelah disetujui, siswa melihatnya");
await page.waitForFunction((n) => Number(document.querySelector("[data-testid=why-missing]")?.textContent) === n, all - 1);
ok(true, "hitungannya turun satu");

await page.click(id("why-q-1-again"));
await page.click(id("why-q-1-again-go"));
await page.waitForSelector(id("why-q-1-again"));
await page.click(id("why-q-1-discard"));
await page.click(id("why-q-1-discard-yes"));
await page.waitForSelector(id("why-q-1-discard"));
const left = await page.evaluate(async () => (await (await fetch("/api/v1/admin/explanations/drafts", { credentials: "same-origin" })).json()).total);
ok(left === drafts.total - 2, "satu disetujui, satu dibuang");
await page.click(id("why-show-look"));
await page.waitForFunction(() => [...document.querySelectorAll("article")].every((a) => a.classList.contains("is-look") || a.textContent.includes("belum diperiksa")));
ok(true, "saringan Perlu dilihat");
await page.click(id("why-show-all"));
await shot(page, "4-setelah-disetujui");
if (drafts.good.length) {
  await page.click(id("why-approve-good"));
  ok(await page.locator(id("why-approve-good-yes")).isVisible(), "menyetujui sekaligus bertanya dulu");
  await page.click(id("why-approve-good-yes"));
  await page.waitForFunction(() => !document.querySelector("[data-testid=why-approve-good]"));
  ok((await missing()) < all - 1, "yang kuncinya cocok disetujui sekaligus");
}
const red = await page.evaluate(() => [...document.querySelectorAll(".tm *")].filter((e) => {
  const [r, g, b] = (getComputedStyle(e).color.match(/\d+/g) ?? []).map(Number);
  return e.textContent.trim() && r > 150 && g < 90 && b < 90;
}).length);
ok(red === 0, "tidak ada teks merah");

const state = await ctx.storageState();
for (const width of [390, 360]) {
  const m = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, storageState: state });
  const mp = await m.newPage();
  await mp.goto(`${B}/course/add-material?section=all&why=1`);
  await mp.waitForSelector(id("why-q-1"));
  const wide = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(wide <= 1, `tanpa geser samping di ${width} px (${wide})`);
  await mp.click(id("why-q-1-edit"));
  ok((await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, `formulir muat di ${width} px`);
  await shot(mp, `ponsel-${width}`);
  await m.close();
}
if (process.env.E2E_LEARNER_EMAIL) {
  const lc = await browser.newContext();
  const lp = await lc.newPage();
  await lp.goto(`${B}/login`);
  await lp.fill("#identifier", process.env.E2E_LEARNER_EMAIL);
  await lp.fill("#password", process.env.E2E_LEARNER_PASSWORD || PASSWORD);
  await lp.click("button[type=submit]");
  await lp.waitForURL((u) => u.pathname !== "/login");
  ok((await lp.evaluate(async () => (await fetch("/api/v1/admin/explanations", { credentials: "same-origin" })).status)) === 403, "akun siswa ditolak");
  await lc.close();
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
