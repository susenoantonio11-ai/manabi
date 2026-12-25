// E2E Vocabulary Master Class (docs/114): halaman /vocabulary (panel masuk, satu kata lima pasangan, gambar stasiun, contoh belajar
// dan latihan, jadwal ulang, hitungan tanggal selesai), kelas /vocabulary/learn dengan papan interaktif, empat jenis latihan,
// dashboard (pencarian, set, My Vocabulary), dan alamat lama /library/vocabulary, di komputer dan ponsel, dalam tiga bahasa.
// Mengubah data: jalankan di lingkungan lokal, bukan produksi. Butuh akun admin dan seed baru. OUT=folder menyimpan tangkapan layar.
// E2E_PSQL=postgresql://… memajukan jadwal ulang dua kata supaya bagian "Perlu diulang" ikut diperiksa. Tanpa itu dilewati.
import { execFileSync } from "node:child_process";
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
const squeeze = (s) => s.replace(/\s/g, "");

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

// Keadaan siswa: satu kata N5 dikuasai, dua kata N5 dinilai
const sets = (await get("vocab/sets?level=5")).items;
const set1 = (await get(`vocab/sets/${sets[0].id}/words`)).items;
for (const w of set1.filter((x) => x.card_id)) await send(`vocab/words/${w.vocabulary_id}/state`, { status: "new" }, "put");
await send(`vocab/words/${set1[0].vocabulary_id}/state`, { status: "mastered" }, "put");
const due = set1.slice(1, 3);
for (const w of due) await send("vocab/study/grade", { vocabulary_id: w.vocabulary_id, grade: "good" });
const psql = process.env.E2E_PSQL;
if (psql) execFileSync("psql", [psql, "-qc", `update learning_progress set due_at = now() - interval '1 day' where item_id in (select id from study_cards where vocabulary_id in (${due.map((w) => `'${w.vocabulary_id}'`)}))`]);
await page.evaluate(() => Object.keys(localStorage).filter((k) => /vocabulary/i.test(k)).forEach((k) => localStorage.removeItem(k)));

// Kata kana tidak boleh berarti kata lain yang bunyinya sama (dulu いつ = five, はい = lung)
for (const [t, m] of [["いつ", "when"], ["ここ", "here"], ["はい", "yes"], ["なる", "become"], ["その", "that"], ["やかん", "kettle"]]) {
  const w = (await get(`vocab/words?q=${encodeURIComponent(t)}&limit=200`)).items.find((x) => x.term === t);
  ok(w.meanings_en.join().includes(m), `${t} berarti ${m}`);
}

// Panel masuk dan pelajaran berikutnya
await page.goto(`${B}/vocabulary`);
await page.waitForSelector($("vocabulary-next-tile"));
ok((await page.title()).startsWith("Vocabulary Master Class"), "judul halaman Vocabulary Master Class");
ok((await page.locator(".avr-chalk").count()) === 1, "hanya satu papan hijau di halaman ini");
const next = (await page.locator($("vocabulary-next-tile")).first().innerText()).trim();
ok(set1.slice(3).some((w) => next.includes(w.term)), "pelajaran berikutnya kata N5 yang belum dimulai");
if (psql) ok((await page.locator($("vocabulary-due-word")).count()) >= 2, "kata yang perlu diulang tampil sesuai data siswa");

// Satu kata Indonesia, lima kata Jepang
for (const [word, i, sentence] of [["pakai", 2, "夏は帽子をかぶります"], ["buka", 3, "靴のひもをほどきます"], ["naik", 0, "毎朝、電車に乗ります"], ["main", 1, "妹はピアノを弾きます"], ["jatuh", 2, "風で自転車が倒れました"]]) {
  await page.click($(`vocabulary-word-${word}`)); await page.click($(`vocabulary-pair-${i}`));
  ok(squeeze(await text("vocabulary-pair-detail")).includes(sentence), `${word}: ${sentence}`);
}
// Gambar stasiun
for (const [lv, i, word] of [[5, 1, "駅"], [4, 3, "忘れ物"], [3, 0, "ホーム"], [2, 4, "ロッカー"], [1, 2, "運賃"]]) {
  await page.click($(`vocabulary-station-level-${lv}`)); await page.click($(`vocabulary-pin-${i}`));
  ok((await text("vocabulary-station-word")).includes(word), `N${lv} menampilkan ${word}`);
}
// Contoh belajar dan latihan
for (const a of ["meaning", "parts", "sentences", "similar", "partners", "exam", "reading", "quiz", "card"]) { await page.click($(`vocabulary-act-${a}`)); ok(await page.locator($(`vocabulary-work-${a}`)).isVisible(), `contoh ${a}`); }
await page.click($("vocabulary-act-partners"));
for (const i of [0, 2, 3, 5]) await page.click($(`vocabulary-partner-${i}`));
ok(/Keempat pasangannya/.test(await text("vocabulary-partner-result")), "empat pasangan 予約 ditemukan");
await page.click($("vocabulary-act-exam"));
for (const [lv, i] of [["5", 1], ["4", 1], ["3", 2], ["2", 0], ["1", 2]]) {
  await page.click($(`vocabulary-sample-level-${lv}`)); await page.click($(`vocabulary-sample-${i}`));
  ok(/^Benar\./.test(await text("vocabulary-sample-why")), `contoh soal ${lv} punya pembahasan`);
}
// Hitungan tanggal selesai mengisi Study Planner
await page.locator($("vocabulary-goal")).getByRole("button", { name: "N5", exact: true }).click();
const n5 = (await get("vocab/overview")).levels.find((l) => l.level === 5);
ok((await text("vocabulary-goal")).includes(`${n5.database_total - n5.mastered} kata sampai N5`), "sisa kata dikurangi kata yang sudah dikuasai");
const plan = new URL(await page.locator($("vocabulary-plan")).getAttribute("href"), B);
ok(plan.searchParams.get("level") === "5" && /^\d{4}-\d\d-\d\d$/.test(plan.searchParams.get("exam")), "level dan tanggal diteruskan ke Study Planner");

// Bagian copyright sama persis dengan halaman lain
const footer = async (path) => { await page.goto(`${B}${path}`); await page.waitForSelector("footer"); return page.evaluate(() => { const f = [...document.querySelectorAll("footer")].at(-1); const s = getComputedStyle(f); const r = f.getBoundingClientRect(); return JSON.stringify([f.innerText, f.className, r.left, r.width, r.height, s.backgroundColor, s.borderTop, s.fontSize]); }); };
const foot = await footer("/vocabulary");
ok(foot.includes("MANABI. All rights reserved."), "bagian copyright tampil");
for (const p of ["/kanji", "/grammar", "/course/jlpt"]) ok((await footer(p)) === foot, `bagian copyright sama dengan ${p}`);

// Tampilan rapi di komputer dan ponsel, tiga bahasa
const views = [["/vocabulary", "vocabulary-next-tile", "hub"], ["/vocabulary/learn?tab=class&level=5", "vocabulary-lesson", "kelas"], ["/vocabulary/learn?tab=practice&drill=exam&level=3", "dokkai-option", "soal"], ["/vocabulary/learn?tab=practice&drill=reading&level=5", "vocabulary-quiz-option", "kuis"], ["/vocabulary/learn?tab=practice&drill=flashcard&level=5", "vocabulary-flashcard", "kartu"], ["/vocabulary/learn?level=5", "vocabulary-set-item", "dashboard"], ["/vocabulary/learn?room=board&step=form&level=5", "vocabulary-live-board", "papan"]];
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

// Masuk Smart Classroom langsung dari panel, lalu lima langkah papan
await page.goto(`${B}/vocabulary`);
await page.locator($("vocabulary-next-tile")).first().click();
await page.waitForFunction((words) => words.includes(document.querySelector("[data-testid=virtual-classroom] .scr-head h1")?.textContent.trim()), set1.map((w) => w.term));
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("vocabulary-live-board"));
const wid = new URL(page.url()).searchParams.get("word");
const word = set1.find((w) => w.vocabulary_id === wid);
ok((await page.innerText("[data-testid=virtual-classroom] .scr-head h1")).includes(word.term), "ruang dibuka di kata yang dipilih");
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
ok(new URL(page.url()).searchParams.get("word") === wid && (await page.innerText("[data-testid=virtual-classroom] .scr-head h1")).includes(word.term), "kata yang tampil tidak berganti sendiri");
await page.click($("vocabulary-board-next-word"));
await page.waitForFunction((x) => new URLSearchParams(location.search).get("word") !== x, wid);
await page.locator($("virtual-class-exit")).first().click();
await page.waitForFunction(() => !new URLSearchParams(location.search).has("room"));
ok((await page.locator($("virtual-classroom")).count()) === 0, "keluar ruang menutup ruang");

// Ulangi kata: flashcard di ruang, nilainya tersimpan
if (psql) {
  await page.goto(`${B}/vocabulary`);
  await page.waitForSelector($("vocabulary-due-word"));
  await page.click($("vocabulary-due-go"));
  await page.waitForSelector($("vocabulary-flashcard"));
  ok(await page.locator($("virtual-classroom")).isVisible(), "Ulangi membuka panel latihan di ruang Smart Classroom");
  const before = (await get("vocab/overview")).due_now;
  await page.click($("vocabulary-flashcard"));
  await page.click($("vocabulary-grade-good"));
  await page.waitForFunction(() => !document.querySelector("[data-testid=vocabulary-grade-good]"));
  ok((await get("vocab/overview")).due_now === before - 1, "nilai Ingat memajukan jadwal ulang");
} else console.log("- bagian Perlu diulang dilewati (E2E_PSQL kosong)");

// Dua kuis sampai selesai: semua jawaban benar
for (const mode of ["reading", "meaning"]) {
  await page.goto(`${B}/vocabulary/learn?tab=practice&drill=${mode}&level=5`);
  await page.waitForSelector($(`vocabulary-quiz-${mode}`));
  let n = 0;
  while (!(await page.locator($("vocabulary-quiz-result")).count())) {
    ok((await page.locator($("vocabulary-quiz-option")).count()) === 4, `kuis ${mode} soal ${++n} punya empat pilihan`);
    await page.locator(`${$("vocabulary-quiz-option")}[data-right]`).click();
    ok(/^Benar\./.test(await text("vocabulary-quiz-why")), `kuis ${mode} soal ${n} benar`);
    await page.click($("vocabulary-quiz-next"));
  }
  ok(new RegExp(`benar ${n} dari ${n}`).test(await text("vocabulary-quiz-result")), `hasil kuis ${mode}`);
}

// Soal JLPT dan JFT
await page.click($("vocabulary-drill-exam"));
await page.click($("vocabulary-exam-level-3"));
await page.waitForSelector($("dokkai-option"));
const restart = page.locator($("vocabulary-exam-restart"));
if (await restart.count()) { await restart.click(); await page.waitForFunction(() => /^0 dari/.test(document.querySelector("[data-testid=vocabulary-exam-progress]")?.textContent ?? "")); }
ok((await page.locator($("dokkai-feedback")).count()) === 0, "kunci dan pembahasan belum tampil");
await page.locator($("dokkai-option")).nth(1).click();
await page.waitForSelector($("dokkai-feedback"));
ok(/Jawabannya/.test(await text("dokkai-feedback")), "pembahasan tampil setelah menjawab");
await page.click($("vocabulary-exam-level-jft"));
await page.waitForSelector($("vocabulary-exam-empty"));
ok(true, "JFT tanpa materi: status kosong yang jujur");

// Dashboard: pencarian, tambah kata, dan alamat lama
await page.goto(`${B}/library/vocabulary?word=${encodeURIComponent("電車")}`);
await page.waitForSelector($("vocabulary-find-item"));
ok(new URL(page.url()).pathname === "/vocabulary/learn" && (await page.inputValue($("vocabulary-find-input"))) === "電車", "?word= lama menjadi pencarian di dashboard");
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
for (const [from, path, has] of [["", "/vocabulary", {}], ["?tab=my&q=abc", "/vocabulary/learn", { view: "dashboard" }], ["?tab=study", "/vocabulary/learn", { drill: "flashcard", tab: "practice" }], ["?tab=jlpt&level=3", "/vocabulary/learn", { view: "dashboard", level: "3" }]]) {
  await page.goto(`${B}/library/vocabulary${from}`);
  const u = new URL(page.url());
  ok(u.pathname === path && Object.entries(has).every(([a, b]) => u.searchParams.get(a) === b), `/library/vocabulary${from} dialihkan ke ${u.pathname}${u.search}`);
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
