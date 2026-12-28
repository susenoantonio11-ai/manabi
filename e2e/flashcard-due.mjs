// E2E halaman hafalan gabungan (/cards/study) dihapus (docs/189): alamat lama dialihkan, pengingat di lonceng dan My Learning membuka
// flashcard yang benar, dan kartu yang waktunya diulang dari semua level keluar dalam satu putaran.
// Butuh backend lokal, scripts.e2e_my_learning, lalu e2e/flashcard-due-seed.py. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { OUT } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const errors = [];
const login = await browser.newContext();
const entry = await login.request.post(`${B}/api/v1/student-portal/login`, { data: { student_id: "MNB-TEST-0001", password: "DemoPass123!" } });
ok(entry.ok(), `login ${entry.status()}`);
const storageState = await login.storageState();
const open = async (width, lang = "id") => {
  const ctx = await browser.newContext({ storageState, viewport: { width, height: width < 800 ? 780 : 900 }, hasTouch: width < 800, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(String(e)));
  return { ctx, p, at: (id) => p.getByTestId(id) };
};
const stats = async () => (await login.request.get(`${B}/api/v1/cards/stats`)).json();

try {
  for (const [from, to] of [["/cards/study", "/vocabulary/flashcard"], ["/cards/study?kind=vocabulary", "/vocabulary/flashcard"], ["/cards/study?kind=kanji", "/kanji/flashcard"], ["/cards", "/vocabulary/flashcard"]]) {
    const r = await login.request.get(B + from, { maxRedirects: 0 });
    ok(r.status() === 307 && new URL(r.headers().location, B).pathname === to, `${from} -> ${to}`);
  }
  const s = await stats();
  ok(s.due_kanji === 2 && s.due_vocabulary === 3 && s.due_now === 5, "2 kanji dan 3 kata waktunya diulang");

  // Tampilan di semua lebar dan bahasa, sebelum jadwalnya berubah
  await Promise.all([[1440, "id"], [1440, "en"], [390, "ja"], [360, "id"], [360, "en"]].map(async ([width, lang]) => {
    const { ctx, p, at } = await open(width, lang);
    for (const page of ["kanji", "vocabulary"]) {
      await p.goto(`${B}/${page}/flashcard`);
      await at("flashcard-due").waitFor();
      await at("flashcard-stock").waitFor();
      const bad = await p.evaluate(messy, ".kf");
      if (OUT) await p.screenshot({ path: `${OUT}/${page}-${width}-${lang}.png` });
      ok(!bad.length, `${page} ${width} px ${lang} rapi ${bad.join(" | ")}`);
    }
    await p.goto(`${B}/my-learning`);
    await at("ml-continue").waitFor();
    const bad = await p.evaluate(messy, ".ml-go");
    if (OUT) await at("ml-continue").screenshot({ path: `${OUT}/my-learning-${width}-${lang}.png` });
    ok(!bad.length && !(await p.locator("a[href^='/cards']").count()), `My Learning ${width} px ${lang} rapi, tanpa tautan lama ${bad.join(" | ")}`);
    await ctx.close();
  }));

  const { p, at } = await open(1440);
  await p.goto(`${B}/my-learning`);
  await at("ml-continue").waitFor();
  ok(await p.locator("[data-testid=ml-next][href='/vocabulary/flashcard']", { hasText: "3 kartu" }).count(), "My Learning menawarkan jenis kartu yang paling banyak menunggu");
  await at("lp-bell").click();
  await p.locator("a[href='/kanji/flashcard']", { hasText: "2 kanji" }).first().waitFor();
  ok(await p.locator("a[href='/vocabulary/flashcard']", { hasText: "3 kata" }).count(), "lonceng: satu pengingat per jenis kartu");
  if (OUT) await p.screenshot({ path: `${OUT}/lonceng.png` });

  // Satu putaran berisi semua level, lalu pengingatnya hilang
  for (const [page, n] of [["kanji", 2], ["vocabulary", 3]]) {
    await p.goto(`${B}/${page}/flashcard`);
    await at("flashcard-due-start").click();
    ok((await at("flashcard-count").innerText()) === `1 dari ${n}` && /Waktunya diulang/.test(await p.locator(".kf-name").innerText()), `${page}: putaran ${n} kartu dari semua level`);
    for (let i = 0; i < n; i++) {
      await at("flashcard-turn").click();
      await at("flashcard-got").click();
    }
    await at("flashcard-result").waitFor();
    await at("flashcard-other").waitFor();
    ok(!(await at("flashcard-progress").count()), `${page}: hasil tanpa kemajuan paket yang tidak dimainkan`);
    await at("flashcard-other").click();
    await at("flashcard-stock").waitFor();
    await at("flashcard-due").waitFor({ state: "detached" });
    ok(true, `${page}: pengingatnya hilang setelah semua diulang`);
  }
  ok((await stats()).due_now === 0, "jadwalnya maju di server");

  // Kata yang baru ditandai: tautannya membuka Paket Materi di levelnya
  await login.request.post(`${B}/api/v1/collect/quick`, { data: { text: "食べる", context: { selected_text: "食べる" } } });
  const { items } = await (await login.request.get(`${B}/api/v1/collect/recent?limit=1`)).json();
  const { card } = items[0];
  await p.goto(`${B}/vocabulary/flashcard?level=${card.jlpt_level ?? 0}&pack=material`);
  await p.locator("[data-testid^='flashcard-pack-KT-'][aria-pressed='true']", { hasText: "Materi" }).waitFor();
  ok(/食べる/.test(await at("flashcard-chars").innerText()), "Paket Materi langsung terbuka dan berisi katanya");
  ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
} finally {
  await browser.close();
}
