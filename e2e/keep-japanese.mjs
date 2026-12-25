// E2E tulisan Jepang tidak ikut terjemahan otomatis browser (docs/111): peniru penerjemah browser mengganti setiap teks
// kecuali yang bertanda translate="no", seperti aturan Google Terjemahan, lalu huruf Jepang dan tata letak harus tetap utuh.
// Halaman kursus butuh backend dengan seed (akun E2E_EMAIL). ONLY_HOME=1 hanya beranda.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const JA = "[\\u3041-\\u309f\\u30a1-\\u30fa\\u30fc-\\u30ff\\u3400-\\u9fff]";
/** Peniru penerjemah browser: teks Jepang menjadi kata Inggris di dalam <font>, juga untuk teks yang muncul belakangan. */
const translate = (ja) => {
  const re = new RegExp(ja);
  window.__broken = [];
  const kept = (el) => el?.closest('[translate="no"], .notranslate, script, style');
  const swap = (n) => {
    if (n.nodeType !== 3 || !re.test(n.data) || !n.parentElement || kept(n.parentElement)) return;
    window.__broken.push(n.data.trim().slice(0, 40));
    const f = document.createElement("font");
    f.textContent = "beginning";
    n.replaceWith(f);
  };
  const run = (root) => { const w = document.createTreeWalker(root, 4), all = []; while (w.nextNode()) all.push(w.currentNode); if (root.nodeType === 3) all.push(root); all.forEach(swap); };
  document.documentElement.classList.add("translated-ltr");
  run(document.body);
  new MutationObserver((l) => l.forEach((m) => (m.type === "characterData" ? swap(m.target) : m.addedNodes.forEach(run)))).observe(document.body, { subtree: true, childList: true, characterData: true });
};
const texts = (p) => p.evaluate((ja) => {
  const re = new RegExp(ja), w = document.createTreeWalker(document.body, 4), all = [];
  while (w.nextNode()) if (re.test(w.currentNode.data) && !w.currentNode.parentElement.closest("script, style")) all.push(w.currentNode.data);
  return all.length;
}, JA);
const roll = async (p) => { await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); }); };

const browser = await chromium.launch();
const errors = [];
const context = async (locale, width) => {
  const c = await browser.newContext({ viewport: { width, height: 900 } });
  await c.addInitScript((l) => { if (!localStorage.getItem("manabi.locale")) localStorage.setItem("manabi.locale", l); }, locale);
  return c;
};
const visit = async (c, path, name) => {
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(`${name} ${e}`));
  await p.goto(B + path);
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.waitForTimeout(800);
  const before = await texts(p);
  await p.evaluate(translate, JA);
  await roll(p);
  await p.waitForTimeout(1200);
  const broken = await p.evaluate(() => window.__broken);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  ok(before > 0 && !broken.length, `${name}: ${before} tulisan Jepang tetap utuh ${broken.slice(0, 5)}`);
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(over <= 0, `${name}: tidak ada geser samping`);
  return p;
};

for (const [locale, width] of [["id", 1440], ["en", 1440], ["ja", 1440], ["ja", 390]]) await visit(await context(locale, width), "/", `beranda-${locale}-${width}`);

// Teks bahasa lain tetap boleh diterjemahkan, dan tandanya dilepas saat teks Jepang berganti bahasa lain
{
  const p = await (await context("id", 1440)).newPage();
  await p.goto(`${B}/`);
  await p.waitForTimeout(1500);
  const free = await p.evaluate(() => { const h = document.querySelector("h1"); return !h.closest('[translate="no"]') && document.documentElement.getAttribute("translate") !== "no"; });
  ok(free, "judul bahasa Indonesia tetap boleh diterjemahkan");
  const flip = await p.evaluate(async () => {
    const e = document.createElement("p"); e.textContent = "始"; document.body.append(e);
    await new Promise((r) => setTimeout(r)); const a = e.getAttribute("translate");
    e.firstChild.data = "mulai"; await new Promise((r) => setTimeout(r));
    return [a, e.getAttribute("translate")];
  });
  ok(flip[0] === "no" && flip[1] === null, "tanda mengikuti isi yang berubah");
  // Ganti bahasa saat halaman sedang diterjemahkan: dimuat ulang supaya bahasanya tidak bercampur
  await p.evaluate(() => { document.documentElement.classList.add("translated-ltr"); window.__old = true; });
  await p.getByTestId("lp-lang").click();
  await p.getByTestId("lp-lang-ja").click();
  await p.waitForFunction(() => !window.__old && document.documentElement.lang === "ja");
  ok((await p.locator("header input").first().getAttribute("placeholder")).includes("検索"), "ganti bahasa saat diterjemahkan: halaman dimuat ulang dalam bahasa Jepang");
}

if (!process.env.ONLY_HOME) {
  for (const [locale, width] of [["id", 1440], ["ja", 1440], ["ja", 390]]) {
    const c = await context(locale, width);
    const login = await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
    ok(login.ok(), "login");
    for (const path of ["/course/jlpt", "/course/jft", "/kanji", "/kanji/learn", "/exam"]) (await visit(c, path, `${path.slice(1).replace("/", "-")}-${locale}-${width}`)).close();
  }
}
ok(!errors.length, `tidak ada galat JavaScript ${errors}`);
await browser.close();
