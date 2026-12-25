// E2E Reading Master Class (docs/115): halaman /practice/reading (panel masuk, satu kalimat lima keterangan, lima kertas, contoh
// belajar dan latihan, berita dan kata tersimpan, hitungan jumlah huruf), kelas /practice/reading/class dengan papan Bacaan
// Interaktif untuk semua bacaan, empat jenis latihan, dashboard, dan tautan Dokkai Practice lama, komputer dan ponsel, tiga bahasa.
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
// Panel masuk dan pelajaran pertama
await page.goto(`${B}/practice/reading`);
await page.waitForSelector($("reading-next-tile"));
ok((await page.title()).startsWith("Reading Master Class"), "judul halaman Reading Master Class");
ok((await page.locator(".avr-chalk").count()) === 1, "hanya satu papan hijau di halaman ini");
ok((await page.locator($("reading-next-tile")).allInnerTexts()).map((x) => x.trim()).includes("ゴミ"), "siswa baru mulai dari bacaan N5 pertama");
ok(!(await page.locator("main").innerText()).includes("Dokkai Practice"), "Dokkai Practice tidak disebut lagi");

// Satu kalimat, lima keterangan
const sentence = async () => (await page.locator(`${$("reading-core-sentence")} p`).allInnerTexts()).map((x) => x.trim());
ok((await sentence())[0] === "きのう、十年の工事を終えて、二つの町を結ぶ長い橋が多くの人に見守られて開通しました。", "kalimat lengkap");
await page.click($("reading-core-all"));
ok((await sentence()).join("|") === "橋が開通しました。|Jembatan dibuka.", "keterangan dilepas, tinggal intinya");
await page.click($("reading-part-how"));
ok((await sentence()).join("|") === "長い橋が開通しました。|Jembatan panjang dibuka.", "satu keterangan dipasang lagi");

// Lima kertas: tepat satu baris menjawab
for (const lv of [5, 4, 3, 2, 1]) {
  await page.click($(`reading-paper-${lv}`));
  const right = page.locator(`${$("reading-paper-line")}[data-right]`);
  ok((await right.count()) === 1, `kertas N${lv} punya satu baris jawaban`);
  const before = await text("reading-paper-verdict");
  await page.locator(`${$("reading-paper-line")}:not([data-right])`).first().click();
  const wrong = await text("reading-paper-verdict");
  await right.click();
  const good = await text("reading-paper-verdict");
  ok(new Set([before, wrong, good]).size === 3, `kertas N${lv} menanggapi baris yang ditekan`);
}
ok(/#berita-\d+$/.test(await page.getAttribute(`${$("reading-paper-source")} a`, "href")), "berita N1 menautkan sumbernya");

// Contoh belajar dan latihan
for (const a of ["read", "words", "point", "order", "gist", "exam", "speed", "quiz", "card"]) { await page.click($(`reading-act-${a}`)); ok(await page.locator($(`reading-work-${a}`)).isVisible(), `contoh ${a}`); }
await page.click($("reading-act-exam"));
for (const id of ["5", "4", "3", "2", "1", "jft"]) {
  await page.click($(`reading-sample-level-${id}`));
  await page.locator(`${$("reading-work-exam")} button[data-testid^=reading-sample-]:not([data-testid*=level])`).first().click();
  ok(/^(Benar|Belum|Bukan|Kurang)/.test(await text("reading-sample-why")), `contoh soal ${id} punya pembahasan`);
}

// Hitungan jumlah huruf
await page.click($("reading-minutes-20")); await page.click($("reading-pace-300"));
ok((await text("reading-goal-total")).startsWith("540.000"), "90 hari x 20 menit x 300 huruf = 540.000");
ok(new URL(await page.locator($("reading-plan")).getAttribute("href"), B).pathname === "/planner", "rencana diteruskan ke Study Planner");

// Bagian copyright sama persis dengan halaman lain
const footer = async (path) => { await page.goto(`${B}${path}`); await page.waitForSelector("footer"); await page.waitForLoadState("networkidle"); return page.evaluate(() => { const f = [...document.querySelectorAll("footer")].at(-1); const s = getComputedStyle(f); const r = f.getBoundingClientRect(); return JSON.stringify([f.innerText, f.className, r.left, r.width, r.height, s.backgroundColor, s.borderTop, s.fontSize]); }); };
const foot = await footer("/practice/reading");
ok(foot.includes("MANABI. All rights reserved."), "bagian copyright tampil");
for (const p of ["/kanji", "/vocabulary"]) { const f = await footer(p); ok(f === foot, `bagian copyright sama dengan ${p}${f === foot ? "" : `\n${foot}\n${f}`}`); }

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
await page.waitForFunction(() => !new URLSearchParams(location.search).has("room"));
ok((await page.locator($("virtual-classroom")).count()) === 0, "keluar ruang menutup ruang");
await page.goto(`${B}/practice/reading`);
await page.waitForFunction(() => !document.querySelector(".km-next-tiles") && document.querySelector("[data-testid=reading-next-lesson] p"));
ok(true, "semua bacaan selesai: panel masuk tidak menawarkan bacaan lagi");
await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("manabi.reading.board")).forEach((k) => localStorage.removeItem(k)));

// Kuis isi semua bacaan
for (const id of LESSONS) {
  await page.goto(`${B}/practice/reading/class?tab=practice&drill=quiz&level=${id[1]}&lesson=${id}`);
  await page.waitForSelector($("reading-quiz-option"));
  let n = 0;
  while (!(await page.locator($("reading-quiz-result")).count())) {
    n++;
    const texts = await page.locator($("reading-quiz-option")).allInnerTexts();
    if (texts.length !== 4 || new Set(texts.map((x) => x.replace(/^\d\s*/, ""))).size !== 4) throw new Error(`${id} soal ${n}: pilihan tidak lengkap`);
    await page.locator(`${$("reading-quiz-option")}[data-right]`).click();
    if (!/^Benar\./.test(await text("reading-quiz-why"))) throw new Error(`${id} soal ${n}: tanpa pembahasan`);
    await page.click($("reading-quiz-next"));
  }
  ok(new RegExp(`${n} dari ${n}`).test(await text("reading-quiz-result")), `kuis isi ${id}: ${n} soal`);
}

// Baca cepat: terlalu cepat ditolak, hasil wajar tersimpan
await page.click($("reading-drill-speed"));
await page.click($("reading-speed-go")); await page.click($("reading-speed-go"));
ok((await page.locator($("reading-speed-last")).count()) === 0, "baca terlalu cepat tidak dicatat");
await page.click($("reading-speed-go"));
await page.waitForTimeout(6000);
await page.click($("reading-speed-go"));
await page.waitForSelector($("reading-speed-last"));
const pace = Number((await text("reading-speed-last")).match(/\d+/)[0]);
ok(pace > 0 && pace <= 1500, `kecepatan tersimpan (${pace} huruf per menit)`);
await page.goto(`${B}/practice/reading`);
await page.waitForSelector(`${$(`reading-pace-${pace}`)}[aria-pressed=true]`);
ok(true, "hitungan jumlah huruf memakai kecepatan siswa");

// Soal JLPT dan JFT, dan tautan Dokkai Practice lama
await page.goto(`${B}/practice/reading/class?level=3&material=${material.id}`);
await page.waitForSelector($("dokkai-option"));
const u = new URL(page.url()).searchParams;
ok(u.get("tab") === "practice" && u.get("drill") === "exam" && u.get("material") === material.id, "tautan materi lama membuka Soal JLPT dan JFT");
const restart = page.locator($("reading-exam-restart"));
if (await restart.count()) { await restart.click(); await page.waitForFunction(() => /^0 dari/.test(document.querySelector("[data-testid=reading-exam-progress]")?.textContent ?? "")); }
ok((await page.locator($("dokkai-feedback")).count()) === 0, "kunci dan pembahasan belum tampil");
// Bank lokal bisa berisi soal N3 tanpa bacaan dari tes lain: maju sampai soal yang punya bacaan
for (let i = 0; i < 80 && !(await page.locator(".dk-passage").count()); i++) await page.click($("reading-exam-next"));
ok(/駅前の店|雨の日/.test(await text("reading-exam")), "teks bacaan tampil sebelum menjawab");
// Layar penuh di soal (docs/125): bacaan dan soal berdampingan, menutupi seluruh layar, lalu keluar lagi
await page.locator($("reading-exam-full")).locator($("tool-fullscreen")).click();
await page.waitForSelector(".is-fullview");
await page.waitForTimeout(400);
ok(await page.evaluate(() => { const r = document.querySelector(".is-fullview").getBoundingClientRect(), a = document.querySelector(".is-fullview .fv-read").getBoundingClientRect(), b = document.querySelector(".is-fullview .fv-ask").getBoundingClientRect(); return r.top === 0 && r.width === innerWidth && Math.abs(r.height - innerHeight) < 1 && !!document.elementFromPoint(innerWidth / 2, 6)?.closest(".is-fullview") && b.left >= a.right; }), "layar penuh: bacaan dan soal berdampingan di seluruh layar");
if (process.env.FULL_SHOT) await page.screenshot({ path: process.env.FULL_SHOT });
await page.locator($("reading-exam-full")).locator($("tool-fullscreen")).click();
await page.waitForSelector(".is-fullview", { state: "detached" });
await page.locator($("dokkai-option")).nth(1).click();
await page.waitForSelector($("dokkai-feedback"));
ok(/Jawabannya/.test(await text("dokkai-feedback")), "pembahasan tampil setelah menjawab");
await page.goto(`${B}/practice/reading/class?level=jft`);
await page.waitForSelector($("reading-exam-empty"));
ok(new URL(page.url()).searchParams.get("exam") === "jft", "tautan JFT lama: status kosong yang jujur");

// Dashboard dan roadmap
await page.goto(`${B}/practice/reading/class?level=5`);
await page.waitForSelector($("reading-center"));
for (const [lv, n] of Object.entries(COUNT)) {
  await page.click($(`dokkai-level-${lv}`));
  await page.waitForFunction(([l, x]) => new URLSearchParams(location.search).get("level") === l && document.querySelectorAll("[data-testid=reading-lesson-item]").length === x, [lv, n]);
  ok(true, `dashboard N${lv}: ${n} bacaan`);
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
const views = [["/practice/reading", "reading-next-tile", "hub"], ["/practice/reading/class?tab=class&level=4", "reading-lesson", "kelas"], ["/practice/reading/class?tab=practice&drill=exam&level=3", "dokkai-option", "soal"], ["/practice/reading/class?tab=practice&drill=quiz&level=1", "reading-quiz-option", "kuis"], ["/practice/reading/class?tab=practice&drill=speed&level=2", "reading-speed-go", "cepat"], ["/practice/reading/class?tab=practice&drill=flashcard", "vocabulary-cards", "kartu"], ["/practice/reading/class?level=5", "reading-center", "dashboard"], ["/practice/reading/class?room=board&step=form&level=1&lesson=n1-1", "reading-live-board", "papan"], ["/practice/reading/library", "dokkai-library", "berita"]];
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
