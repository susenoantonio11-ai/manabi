// Tampilan hasil simulasi JLPT N3 lengkap (101 soal) dan simulasi JFT 48 soal di komputer dan ponsel (docs/125). Isi sesi dibuat di tes ini
// dan hanya dijawab ke browser, tidak masuk database. Butuh akun lokal. BASE_URL, OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };

const N3 = [["vocab", 30, 26, [["kanji", "kanji_reading", 8], ["kanji", "orthography", 6], ["vocabulary", "context", 11], ["vocabulary", "paraphrase", 5], ["vocabulary", "usage", 5]]],
  ["grammar_reading", 70, 70, [["grammar", "fill_blank", 13], ["grammar", "sentence_order", 5], ["grammar", "text_grammar", 4], ["reading", "comprehension", 14], ["reading", "info_retrieval", 2]]],
  ["listening", 40, 38, [["listening", "listening_task", 6], ["listening", "listening_point", 6], ["listening", "listening_summary", 3], ["listening", "quick_response", 13, 3]]]];
const ASK = { kanji: "約束の時間に遅れてすみません。", vocabulary: "電車の中に傘を（　　）しまった。", grammar: "毎日練習した（　　）、漢字が読めるようになった。", reading: "会議は何時からですか。", listening: "どう答えますか。" };
const item = (n, category, question_type, section, closed, opts = 4) => {
  const wrong = n % 4 === 1, key = (n * 7) % opts, picked = wrong ? (key + 1) % opts : key;
  const id = `q${n}`;
  return { position: n, question_id: id, code: id, section, marked: !closed && n === 38, category, question_type, prompt_ja: null, passage_ja: category === "reading" ? "会議は三時からの予定でしたが、一時間早くなりました。部屋は二階から三階に変わりました。資料は前の日までに送ってください。" : null, stem_ja: ASK[category], target_text: null,
    options: ["一時", "二時", "三時", "四時"].slice(0, opts).map((text_ja, i) => ({ id: `${id}-${i}`, position: i + 1, text_ja })), furigana: null,
    answer: closed || n < 41 ? { selected_option_id: `${id}-${picked}`, is_correct: closed ? !wrong : null, correct_option_id: closed ? `${id}-${key}` : null } : null,
    revealed: closed, answer_origin: null, explanation: closed ? "Waktunya maju satu jam dari jam tiga." : null, translation_id: null, recovered: closed && wrong && n % 5 === 0 };
};
const base = { kind: "practice", started_at: "2026-12-25T10:00:00Z", submitted_at: null, estimated_result: null, instant_feedback: false, remaining_seconds: null, breakdown: null, timer: null, config: { ai_analysis: false } };
let n = 0;
const jlpt = N3.flatMap(([sec, , , ms]) => ms.flatMap(([c, q, count, opts]) => Array.from({ length: count }, () => item(++n, c, q, sec, true, opts))));
const right = jlpt.filter((x) => x.answer.is_correct).length;
n = 0;
const jft = ["kanji", "grammar", "listening", "reading"].flatMap((c) => Array.from({ length: 12 }, () => item(++n, c, null, null, false)));
const SESSIONS = {
  "uji-jlpt": { ...base, id: "uji-jlpt", kind: "mock", mode: "mock", status: "submitted", submitted_at: "2026-12-25T12:20:00Z", time_limit_seconds: 8400, total_questions: 101, answered: 101, correct_count: right, title: "Mock N3", level: 3, source: null, items: jlpt,
    timer: { status: "submitted", current: 2, remaining_seconds: null, sections: N3.map(([key, limit, used]) => ({ key, title: key, categories: [], limit_s: limit * 60, used_s: used * 60, remaining_s: 0, status: "done" })) },
    estimated_result: { version: 2, level: 3, sections: [["language", "言語知識（文字・語彙・文法）", 57, 43, 45], ["reading", "読解", 16, 12, 45], ["listening", "聴解", 28, 21, 45]].map(([key, section, total, correct, x]) => ({ key, section, total, correct, scaled_estimate: x, meets_sectional_19: true, tested: true, max: 60, min: 19, meets_min: true })),
      max_per_section: 60, official_pass_total: 95, official_sectional_min: 19, listening_tested: true, disclaimer: "", total_estimate: 135, total_max: 180, pass_total: 95, all_sections_tested: true, verdict: "pass", weakest_category: "grammar", recommendations: [],
      ai: { summary: "Perkiraan nilaimu di atas batas lulus.", strengths: ["Bacaan pendek stabil."], weaknesses: ["Nomor grammar masih sering tertukar."], recommendations: [{ title: "Ulangi pola", detail: "Lima belas menit setiap hari.", category: "grammar" }], model: "model-uji" } } },
  "uji-jft": { ...base, id: "uji-jft", mode: "exam", status: "in_progress", time_limit_seconds: 3600, remaining_seconds: 1025, total_questions: 48, answered: 40, correct_count: null, title: "JFT Simulation", level: 4, source: "jft", items: jft },
};
n = 0;
const jftDone = ["kanji", "grammar", "listening", "reading"].flatMap((c) => Array.from({ length: 12 }, () => item(++n, c, null, null, true))).map((x) => ({ ...x, answer: { ...x.answer, time_spent_ms: 20000 } }));
SESSIONS["uji-jft-selesai"] = { ...SESSIONS["uji-jft"], id: "uji-jft-selesai", status: "submitted", submitted_at: "2026-12-25T10:20:00Z", answered: 48, correct_count: 36, config: {}, items: jftDone };

const browser = await chromium.launch();
for (const width of [1440, 390, 360]) {
  const c = await browser.newContext({ viewport: { width, height: 844 }, locale: "id-ID", reducedMotion: "reduce", deviceScaleFactor: OUT ? 2 : 1 });
  c.setDefaultTimeout(20000);
  await c.addInitScript(() => { try { localStorage.setItem("manabi.locale", "id"); } catch { /* about:blank */ } });
  await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  const p = await c.newPage();
  await p.route(/\/practice\/sessions\/uji-/, (r) => r.fulfill({ json: SESSIONS[r.request().url().match(/uji-[\w-]+/)[0]] }));
  const shot = async (name, fullPage = true) => {
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name} ${width}: tidak bergeser ke samping`);
    if (OUT) { if (fullPage) await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage }); }
  };
  /** Teks tombol dan judul tidak terpotong. */
  const cut = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), sel);

  await p.goto(`${B}/mock-exam/session/uji-jlpt`);
  await p.getByTestId("mock-result").waitFor();
  await shot("hasil-jlpt");
  const ai = await p.getByTestId("ai-analysis").innerText();
  ok(ai.startsWith("Analisis Hasil Ujian") && !/AI|model-uji/.test(ai), `hasil JLPT ${width}: Analisis Hasil Ujian tanpa keterangan AI`);
  ok((await p.locator(".rx-pad button").count()) === 101, `hasil JLPT ${width}: semua nomor ada`);
  ok(!(await cut(".rx .rx-btn, .rx-pad h3, .rx-tabs button, .rx-verdict")).length, `hasil JLPT ${width}: tidak ada teks terpotong`);
  if (width < 1024) {
    ok((await p.locator(".rx-pad:visible").count()) === 1, `hasil JLPT ${width}: satu kertas sekali tampil`);
    await p.getByTestId("paper-tab-2").click();
    ok(await p.getByRole("heading", { name: "問題４　即時応答" }).isVisible(), `hasil JLPT ${width}: kertas lain bisa dibuka`);
  }
  await p.locator(".rx-pad:visible button.is-yellow").first().click();
  await p.getByTestId("way-home").waitFor();
  await shot("hasil-jlpt-soal", false);

  // Hasil JFT: keterangan, waktu per bagian, dan analisis yang sama dengan JLPT, dibuat setelah hasilnya dibuka
  let asked = null;
  await p.route(/uji-jft-selesai\/analysis/, (r) => { asked = r.request().postDataJSON(); r.fulfill({ json: { ...SESSIONS["uji-jft-selesai"], analysis: SESSIONS["uji-jlpt"].estimated_result.ai } }); });
  await p.goto(`${B}/practice/session/uji-jft-selesai`);
  await p.getByTestId("jft-result").waitFor();
  await p.getByText("Lima belas menit setiap hari", { exact: false }).waitFor();
  const jftAi = await p.getByTestId("ai-analysis").innerText();
  ok(asked?.lang === "id" && jftAi.startsWith("Analisis Hasil Ujian") && !/Contoh|model-uji/.test(jftAi), `hasil JFT ${width}: analisis dibuat dalam bahasa situs`);
  ok(/文字と語彙\s*04:00, sekitar 20 detik per soal/.test(await p.getByTestId("paper-time").innerText()), `hasil JFT ${width}: waktu per bagian`);
  ok((await p.getByTestId("part-scores").innerText()).includes("9/12"), `hasil JFT ${width}: benar per bagian`);
  ok(!(await cut(".rx .rx-btn, .rx-pad h3, .rx-bars span, .rx-verdict")).length, `hasil JFT ${width}: tidak ada teks terpotong`);
  await shot("hasil-jft");

  await p.goto(`${B}/practice/session/uji-jft`);
  await p.getByTestId("part-strip").waitFor();
  ok((await p.getByTestId("part-strip").locator("[aria-current]").innerText()).includes("読解") && (await p.getByTestId("question-count").innerText()) === "Soal 5 dari 12", `JFT ${width}: lanjut di soal pertama yang kosong`);
  await shot("ruang-jft");
  const long = await cut(".rx .rx-btn, .rx-papers b, .rx-top p");
  ok(!long.length, `JFT ${width}: tidak ada teks terpotong ${long}`);
  ok(await p.locator(".rx-tools > .rx-btn:visible").evaluateAll((e) => new Set(e.map((x) => x.getBoundingClientRect().top)).size === 1 && e.every((x) => x.getBoundingClientRect().right <= innerWidth)), `JFT ${width}: alat ujian satu baris`);
  ok(new Set(await p.locator(".rx-papers button").evaluateAll((e) => e.map((x) => x.getBoundingClientRect().top))).size === 1, `JFT ${width}: empat bagian satu baris`);
  const foot = await p.locator(".rx-book > footer .rx-btn").evaluateAll((e) => e.map((x) => x.getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.height)].join()));
  ok(new Set(foot).size === 1, `JFT ${width}: tombol soal satu baris dan sama tinggi`);
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor();
  await shot("ruang-jft-layar-penuh", false);
  await p.getByTestId("tool-fullscreen").click();
  await p.locator(".is-fullview").waitFor({ state: "detached" });
  if (width >= 1024) await p.getByTestId("room-finish").click();
  else { await p.getByTestId("pad-open").click(); await p.waitForTimeout(400); await shot("lembar-jft", false); await p.getByRole("dialog").getByRole("button", { name: "Selesaikan ujian" }).click(); }
  await p.getByTestId("hand-in-go").waitFor();
  await p.waitForTimeout(400);
  await shot("jendela-kumpulkan", false);
  ok((await p.getByTestId("hand-in").locator(".rx-ask-sheet button").count()) === 9, `jendela ${width}: delapan nomor kosong dan satu ditandai`);
  await c.close();
}
await browser.close();
console.log(failed ? `${failed} gagal` : "semua lolos");
process.exit(failed ? 1 : 0);
