// E2E ruang kelas membaca (docs/115, docs/160): papan Bacaan Interaktif untuk semua bacaan, Baca cepat, daftar bacaan di tab Materi,
// dan tautan Dokkai Practice lama, komputer dan ponsel, tiga bahasa. Pintu masuknya diuji di class-entry.mjs.
// Mengubah data: jalankan di lingkungan lokal, bukan produksi. Butuh akun admin dan seed baru. OUT=folder menyimpan tangkapan layar.
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;
const LESSONS = ["n5-1", "n5-2", "n5-3", "n4-1", "n4-2", "n4-3", "n3-1", "n3-2", "n2-1", "n2-2", "n1-1", "n1-2"];
const COUNT = { 5: 3, 4: 3, 3: 2, 2: 2, 1: 2 };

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

// Data uji: dua soal membaca N3 dipublikasikan ke Learning Materials
const N3 = async () => (await get("learning-materials/catalog?level=3")).materials.filter((m) => m.category_counts.reading);
if (!(await N3()).length) {
  let rid;
  for (const [passage_ja, stem_ja, a, b] of [["駅前の店は、来週の月曜日から三日間休む。", "店はいつまで休むか。", "水曜日", "金曜日"], ["雨の日は、バスが遅れることが多い。だから、私は早めに家を出る。", "私が早めに家を出るのはなぜか。", "バスが遅れるから", "店が休むから"]]) {
    const q = await send("questions", { category: "reading", passage_ja, stem_ja, options: [{ text_ja: b }, { text_ja: a }], correct_position: 2, explanation: `Jawabannya ${a}.`, verification_status: "verified" });
    rid = (await get(`question-bank/questions/${q.id}/record`)).record_id;
  }
  await page.request.patch(`${B}/api/v1/question-bank/records/${rid}`, { data: { name: "Bacaan uji N3", jlpt_level: 3 } });
  await send("question-bank/transfers", { record_ids: [rid], destination: "learning_material", idempotency_key: `reading-${Date.now()}` });
}
const material = (await N3())[0];
ok(!!material, "ada materi membaca N3");
await page.evaluate(() => Object.keys(localStorage).filter((k) => /reading|dokkai/i.test(k)).forEach((k) => localStorage.removeItem(k)));

// PART=tampilan hanya memeriksa tampilan (bagian terakhir)
if (process.env.PART !== "tampilan") {
// Papan Bacaan Interaktif: kelima langkah di semua bacaan
const step = () => page.getAttribute($("reading-live-board"), "data-step");
const isDone = async (s) => (await page.getAttribute($(`reading-step-${s}`), "data-done")) === "true";
const news = readdirSync(new URL("../frontend/src/content/dokkai-news/", import.meta.url)).map((f) => readFileSync(new URL(`../frontend/src/content/dokkai-news/${encodeURIComponent(f)}`, import.meta.url), "utf8")).join("\n");
for (const id of LESSONS) {
  await page.goto(`${B}/practice/reading/class?room=board&level=${id[1]}&lesson=${id}`);
  await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
  await page.waitForSelector($("reading-live-board"));
  const lines = page.locator("[data-testid^=reading-board-line-]:not([data-testid$=meaning])");
  if (id === "n1-1") for (const x of await lines.allInnerTexts()) ok(news.includes(x.trim()), `n1-1: kalimat berita tidak diubah (${x.slice(0, 12)}…)`);
  for (const x of await lines.all()) await x.click();
  const read = await isDone("read");
  await page.click($("reading-board-next"));
  await page.waitForSelector($("reading-match-l"));
  while (!(await page.locator($("reading-match-over")).count())) {
    const l = page.locator(`${$("reading-match-l")}:enabled`).first();
    const c = await l.getAttribute("data-char");
    await l.click();
    await page.locator(`${$("reading-match-r")}[data-char="${c}"]`).click();
    await page.waitForTimeout(80);
  }
  const words = await isDone("words");
  await page.click($("reading-board-next"));
  const point = page.locator(`${$("reading-board-point")}[data-right]`);
  const points = await point.count();
  const others = await page.locator(`${$("reading-board-point")}:not([data-right])`).count();
  const marks = await page.locator(`${$("reading-live-board")} mark`).count();
  if (OUT && id === "n4-3") await page.screenshot({ path: `${OUT}/papan-tunjuk.png`, fullPage: true });
  await point.first().click();
  const pointed = await isDone("point");
  await page.click($("reading-board-next"));
  const n = await page.locator($("reading-board-event")).count();
  for (let i = 0; i < n; i++) await page.click(`${$("reading-board-event")}[data-order="${i}"]`);
  const order = await isDone("order");
  await page.click($("reading-board-next"));
  const gists = await page.locator(`${$("reading-board-gist")}[data-right]`).count();
  await page.click(`${$("reading-board-gist")}[data-right]`);
  const gist = await isDone("gist");
  await page.click($("reading-board-next"));
  ok(read && words && pointed && order && gist && (await step()) === "finish" && points === 1 && others >= 2 && marks >= 1 && gists === 1, `${id}: lima langkah selesai, satu jawaban kata tunjuk dan satu judul`);
  ok(new URL(page.url()).searchParams.get("lesson") === id, `${id}: bacaan yang tampil tidak berganti sendiri`);
}
if (OUT) await page.screenshot({ path: `${OUT}/papan-selesai.png`, fullPage: true });
await page.locator($("virtual-class-exit")).first().click();
await page.waitForURL(`${B}/#program`);
ok(true, "Keluar kembali ke daftar program");
await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("manabi.reading.board")).forEach((k) => localStorage.removeItem(k)));

// Isi tab Latihan diperiksa di e2e/material-practice.mjs (docs/128)
// Baca cepat: terlalu cepat ditolak, hasil wajar tersimpan
await page.goto(`${B}/practice/reading/class?tab=practice&drill=speed&level=4`);
await page.click($("reading-speed-go")); await page.click($("reading-speed-go"));
ok((await page.locator($("reading-speed-last")).count()) === 0, "baca terlalu cepat tidak dicatat");
await page.click($("reading-speed-go"));
await page.waitForTimeout(6000);
await page.click($("reading-speed-go"));
await page.waitForSelector($("reading-speed-last"));
const pace = Number((await text("reading-speed-last")).match(/\d+/)[0]);
ok(pace > 0 && pace <= 1500, `kecepatan tersimpan (${pace} huruf per menit)`);

// Tautan Dokkai Practice lama
await page.goto(`${B}/practice/reading/class?level=3&material=${material.id}`);
await page.waitForURL((u) => u.pathname === `/practice/materials/${material.id}`);
ok(true, "tautan materi lama membuka materinya");
await page.goto(`${B}/practice/reading/class?level=jft`);
await page.waitForURL((u) => u.pathname === "/exam/study" && u.searchParams.get("exam") === "jft");
ok(true, "tautan JFT lama membuka Ruang Belajar JFT");

// Daftar bacaan di tab Materi dan roadmap
await page.goto(`${B}/practice/reading/class?tab=material&level=5`);
await page.waitForSelector($("reading-center"));
for (const [lv, n] of Object.entries(COUNT)) {
  await page.click($(`dokkai-level-${lv}`));
  await page.waitForFunction(([l, x]) => new URLSearchParams(location.search).get("level") === l && document.querySelectorAll("[data-testid=reading-lesson-item]").length === x, [lv, n]);
  ok(true, `tab Materi N${lv}: ${n} bacaan`);
}
await page.click($("dokkai-level-3"));
await page.locator($("reading-lesson-item")).first().click();
await page.click("[data-testid=virtual-tab-materials]");
await page.waitForSelector($("reading-lesson"));
ok(await page.locator($("reading-roadmap")).isVisible(), "bacaan dibuka di kelas bersama roadmap");
await page.waitForSelector($("reading-source-1"));
ok(true, "materi soal N3 tampil sebagai sumber di roadmap");

}

// Tampilan rapi di komputer dan ponsel, tiga bahasa
const views = [["/practice/reading/class?tab=class&level=4", "reading-lesson", "kelas"], ["/practice/reading/class?tab=practice&drill=quiz&level=1", "practice-setup-quiz", "kuis"], ["/practice/reading/class?tab=practice&drill=speed&level=2", "reading-speed-go", "cepat"], ["/practice/reading/class?tab=practice&drill=flashcard", "practice-setup-flashcard", "kartu"], ["/practice/reading/class?tab=material&level=5", "reading-center", "materi"], ["/practice/reading/class?room=board&step=form&level=1&lesson=n1-1", "reading-live-board", "papan"], ["/practice/reading/library?article=200339&tab=slide", "dokkai-library", "berita"]];
for (const lang of ["id", "en", "ja"]) { // bahasa bergantian karena tersimpan di akun, kedua ukuran layar bersamaan
  await Promise.all([1440, 390].map(async (w) => {
    const c = await browser.newContext({ storageState: await ctx.storageState(), viewport: { width: w, height: 900 } });
    await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
    const p = await c.newPage();
    p.setDefaultTimeout(40000);
    p.on("pageerror", (e) => errors.push(`${lang} ${e}`));
    for (const [path, ready, name] of views) {
      await p.goto(`${B}${path}`);
      await p.waitForSelector($(ready));
      await p.waitForTimeout(900);
      const r = await p.evaluate(() => ({
        over: document.documentElement.scrollWidth - innerWidth,
        raw: (document.body.innerText.match(/dokkai\.\w+|vocabEco\.\w+|kanjiEco\.\w+|classDash\.\w+|\{\w+\}/g) ?? []).join(),
        red: [...document.querySelectorAll("main *")].filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim())).filter((n) => { const [a, b, c] = getComputedStyle(n).color.match(/\d+/g).map(Number); return a > 150 && b < 110 && c < 110; }).length,
      }));
      if (OUT) await p.screenshot({ path: `${OUT}/${name}-${lang}-${w}.png`, fullPage: true });
      ok(r.over <= 0 && r.red === 0 && !r.raw, `${lang} ${path} (${w}px) rapi ${JSON.stringify(r)}`);
    }
    await c.close();
  }));
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
