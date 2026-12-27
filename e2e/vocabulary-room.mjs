// E2E ruang kelas kosakata (docs/114, docs/160): lima langkah papan Kosakata Interaktif, status kata, pencarian dan favorit di tab
// Materi, dan alamat lama /library/vocabulary. Pintu masuknya diuji di class-entry.mjs, isi tab Latihan di material-practice.mjs.
// Mengubah data: jalankan di lingkungan lokal, bukan produksi. Butuh akun admin dan seed baru. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");
const get = async (p) => (await page.request.get(`${B}/api/v1/${p}`)).json();
const send = async (p, data, method = "post") => {
  const r = await page.request[method](`${B}/api/v1/${p}`, { data });
  if (!r.ok()) throw new Error(`${p} ${r.status()} ${await r.text()}`);
  return r.json();
};
const text = (id) => page.innerText($(id));

await page.request.post(`${B}/api/v1/ai/consent`, { data: { consent: true } }); // dialog izin AI tidak ikut diuji di sini

// Data uji: dua soal kosakata N3 dipublikasikan ke Learning Materials
const N3 = async () => (await get("learning-materials/catalog?level=3")).materials.filter((m) => m.category_counts.vocabulary);
if (!(await N3()).length) {
  let rid;
  for (const [stem_ja, a, b] of [["駅の階段で（　）、足にけがをした。", "転んで", "包んで"], ["電車が駅で一時間（　）した。", "停車", "貯金"]]) {
    const q = await send("questions", { category: "vocabulary", stem_ja, options: [{ text_ja: b }, { text_ja: a }], correct_position: 2, explanation: `Jawabannya ${a}.`, verification_status: "verified" });
    rid = (await get(`question-bank/questions/${q.id}/record`)).record_id;
  }
  await page.request.patch(`${B}/api/v1/question-bank/records/${rid}`, { data: { name: "Kosakata uji N3", jlpt_level: 3 } });
  await send("question-bank/transfers", { record_ids: [rid], destination: "learning_material", idempotency_key: `vocabulary-${Date.now()}` });
}
ok((await N3()).length > 0, "ada materi kosakata N3");

// Keadaan siswa: satu kata N5 dikuasai
const sets = (await get("vocab/sets?level=5")).items;
const set1 = (await get(`vocab/sets/${sets[0].id}/words`)).items;
for (const w of set1.filter((x) => x.card_id)) await send(`vocab/words/${w.vocabulary_id}/state`, { status: "new" }, "put");
await send(`vocab/words/${set1[0].vocabulary_id}/state`, { status: "mastered" }, "put");
await page.evaluate(() => Object.keys(localStorage).filter((k) => /vocabulary/i.test(k)).forEach((k) => localStorage.removeItem(k)));

// Kata kana tidak boleh berarti kata lain yang bunyinya sama (dulu いつ = five, はい = lung)
for (const [t, m] of [["いつ", "when"], ["ここ", "here"], ["はい", "yes"], ["なる", "become"], ["その", "that"], ["やかん", "kettle"]]) {
  const w = (await get(`vocab/words?q=${encodeURIComponent(t)}&limit=200`)).items.find((x) => x.term === t);
  ok(w.meanings_en.join().includes(m), `${t} berarti ${m}`);
}

// Tampilan rapi di komputer dan ponsel, tiga bahasa
const views = [["/vocabulary/learn?tab=class&level=5", "vocabulary-lesson", "kelas"], ["/vocabulary/learn?tab=practice&drill=reading&level=5", "practice-setup-reading", "kuis"], ["/vocabulary/learn?tab=material&level=5", "vocabulary-set-item", "materi"], ["/vocabulary/learn?room=board&step=form&level=5", "vocabulary-live-board", "papan"]];
for (const lang of ["id", "en", "ja"]) { // bergantian, karena bahasa ikut tersimpan di akun
  const c = await browser.newContext({ storageState: await ctx.storageState() });
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  const p = await c.newPage();
  p.setDefaultTimeout(40000);
  p.on("pageerror", (e) => errors.push(`${lang} ${e}`));
  for (const w of [1440, 390]) {
    await p.setViewportSize({ width: w, height: 900 });
    for (const [path, ready, name] of views) {
      await p.goto(`${B}${path}`);
      await p.waitForSelector($(ready));
      await p.waitForTimeout(900);
      const r = await p.evaluate(() => ({
        over: document.documentElement.scrollWidth - innerWidth,
        raw: (document.body.innerText.match(/vocabEco\.\w+|kanjiEco\.\w+|classDash\.\w+|\{\w+\}/g) ?? []).join(),
        red: [...document.querySelectorAll("main *")].filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim())).filter((n) => { const [a, b, c] = getComputedStyle(n).color.match(/\d+/g).map(Number); return a > 150 && b < 110 && c < 110; }).length,
      }));
      ok(r.over <= 0 && r.red === 0 && !r.raw, `${lang} ${path} (${w}px) rapi ${JSON.stringify(r)}`);
      if (OUT) await p.screenshot({ path: `${OUT}/${name}-${lang}-${w}.png`, fullPage: true });
    }
  }
  await c.close();
}

// Papan satu kata: lima langkah
await page.goto(`${B}/vocabulary/learn?room=board&level=5&set=${sets[0].id}&word=${set1[5].vocabulary_id}`);
await page.waitForFunction((words) => words.includes(document.querySelector("[data-testid=virtual-classroom] .scr-bar h1")?.textContent.trim()), set1.map((w) => w.term));
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("vocabulary-live-board"));
const wid = new URL(page.url()).searchParams.get("word");
const word = set1.find((w) => w.vocabulary_id === wid);
ok((await page.innerText("[data-testid=virtual-classroom] .scr-bar h1")).includes(word.term), "ruang dibuka di kata yang dipilih");
const step = () => page.getAttribute($("vocabulary-live-board"), "data-step");
await page.click($("vocabulary-board-next"));
ok((await step()) === "parts", "langkah kedua: kanji penyusun");
await page.click($("vocabulary-board-next"));
await page.waitForSelector(`${$("vocabulary-board-sentence")}, ${$("vocabulary-board-understood")}`);
if (await page.locator($("vocabulary-board-understood")).count()) await page.click($("vocabulary-board-understood"));
else for (const x of await page.locator($("vocabulary-board-sentence")).all()) await x.click();
ok((await page.getAttribute($("vocabulary-step-sentences"), "data-done")) === "true", "semua kalimat dibalik, langkahnya selesai");
await page.click($("vocabulary-board-next"));
await page.waitForSelector(`${$("vocabulary-board-use")}, ${$("vocabulary-board-understood")}`);
if (OUT) await page.screenshot({ path: `${OUT}/papan-pakai.png`, fullPage: true });
if (await page.locator($("vocabulary-board-understood")).count()) await page.click($("vocabulary-board-understood"));
else await page.click(`${$("vocabulary-board-option")}[data-right]`);
ok((await page.getAttribute($("vocabulary-step-use"), "data-done")) === "true", "kata dipakai di kalimat yang tepat");
await page.click($("vocabulary-board-next"));
await page.waitForSelector($("vocabulary-match-l"));
if (OUT) await page.screenshot({ path: `${OUT}/papan-cocok.png`, fullPage: true });
while (!(await page.locator($("vocabulary-match-over")).count())) {
  const l = page.locator(`${$("vocabulary-match-l")}:enabled`).first();
  const id = await l.getAttribute("data-char");
  await l.click();
  await page.locator(`${$("vocabulary-match-r")}[data-char="${id}"]`).click();
  await page.waitForTimeout(120);
}
await page.click($("vocabulary-board-next"));
await page.click($("vocabulary-board-mastered"));
await page.waitForFunction(() => !document.querySelector("[data-testid=vocabulary-board-mastered]"));
ok((await get(`vocab/words/${wid}`)).status === "mastered", "kata ditandai dikuasai dari papan");
ok(new URL(page.url()).searchParams.get("word") === wid && (await page.innerText("[data-testid=virtual-classroom] .scr-bar h1")).includes(word.term), "kata yang tampil tidak berganti sendiri");
await page.click($("vocabulary-board-next-word"));
await page.waitForFunction((x) => new URLSearchParams(location.search).get("word") !== x, wid);
await page.locator($("virtual-class-exit")).first().click();
await page.waitForURL(`${B}/#program`);
ok(true, "Keluar kembali ke daftar program");

// Isi tab Latihan diperiksa di e2e/material-practice.mjs (docs/128)
// Tab Materi: pencarian dan alamat lama
await page.goto(`${B}/library/vocabulary?word=${encodeURIComponent("電車")}`);
await page.waitForSelector($("vocabulary-find-item"));
ok(new URL(page.url()).pathname === "/vocabulary/learn" && (await page.inputValue($("vocabulary-find-input"))) === "電車", "?word= lama menjadi pencarian di tab Materi");
await page.waitForTimeout(1500);
if (await page.locator("[role=dialog]").count()) await page.keyboard.press("Escape"); // kata yang sudah dikoleksi langsung membuka detailnya
await page.locator($("vocabulary-find-item")).first().click();
await page.click($("virtual-tab-materials"));
await page.waitForSelector($("vocabulary-term"));
ok((await text("vocabulary-term")).includes("電車"), "hasil pencarian membuka kelas di kata itu");
ok(!!new URL(page.url()).searchParams.get("set"), "set kata ikut terbuka di roadmap");
await page.click($("vocabulary-bookmark"));
await page.waitForFunction(() => document.querySelector("[data-testid=vocabulary-bookmark]")?.getAttribute("aria-pressed") === "true");
ok(true, "kata tersimpan di favorit");
await page.click($("vocabulary-bookmark"));
await page.waitForFunction(() => document.querySelector("[data-testid=vocabulary-bookmark]")?.getAttribute("aria-pressed") === "false");
for (const [from, path, has] of [["?tab=my&q=abc", "/vocabulary/learn", { tab: "material" }], ["?tab=study", "/vocabulary/learn", { drill: "flashcard", tab: "practice" }], ["?tab=jlpt&level=3", "/vocabulary/learn", { level: "3" }]]) {
  await page.goto(`${B}/library/vocabulary${from}`);
  const u = new URL(page.url());
  ok(u.pathname === path && Object.entries(has).every(([a, b]) => u.searchParams.get(a) === b), `/library/vocabulary${from} dialihkan ke ${u.pathname}${u.search}`);
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
