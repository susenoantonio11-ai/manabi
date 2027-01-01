// Jalan pulang dari pelajaran ke halaman hasil (docs/125): hasil JLPT, JFT, ujian kelas, dan kuis. Alasan singkat langsung terbaca, pelajaran terbuka
// tanpa halaman depan kelas, lalu tombol Kembali dan tombol kembali browser pulang ke soal yang sama. Isi sesi dibuat di tes ini, tidak masuk database.
// Butuh akun lokal dan Grammar Library. BASE_URL, OUT opsional.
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

const browser = await chromium.launch();
const login = { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } };
const api = await browser.newContext();
await api.request.post(`${B}/api/v1/auth/login`, login);
const point = (await (await api.request.get(`${B}/api/v1/grammar?level=1`)).json())[0];
ok(!!point?.id, `ada pola di Grammar Library: ${point?.pattern}`);

const CATS = [["grammar", "fill_blank", "日本に来た（　　）です。", ["ところ", "ばかり", "まま", "きり"]], ["kanji", "kanji_reading", "約束の時間に遅れてすみません。", ["やくそく", "けいやく", "よやく", "せつやく"]],
  ["vocabulary", "context", "電車の中に傘を（　　）しまった。", ["忘れて", "落ちて", "消えて", "倒れて"]], ["reading", "comprehension", "会議は何時からですか。", ["一時", "二時", "三時", "四時"]], ["listening", "quick_response", "どう答えますか。", ["1", "2", "3"]]];
const SECTION = { kanji: "vocab", vocabulary: "vocab", grammar: "grammar_reading", reading: "grammar_reading", listening: "listening" };
const items = (jlpt) => CATS.flatMap(([category, question_type, stem_ja, options], c) => [0, 1, 2].map((k) => {
  const n = c * 3 + k + 1, id = `soal-${n}`, right = k === 2;
  return { position: n, question_id: id, code: id, section: jlpt ? SECTION[category] : null, marked: false, category, question_type, prompt_ja: null, stem_ja, target_text: category === "kanji" ? "約束" : null,
    passage_ja: category === "reading" ? "会議は三時からの予定でしたが、一時間早くなりました。" : null, options: options.map((text_ja, i) => ({ id: `${id}-${i}`, position: i + 1, text_ja })), furigana: null,
    answer: { selected_option_id: `${id}-${right ? 1 : 0}`, is_correct: right, correct_option_id: `${id}-1` }, revealed: true, answer_origin: null, translation_id: "Terjemahan soal.", recovered: false,
    explanation: k === 1 && category !== "grammar" ? null : "Kalimat pertama alasannya. Kalimat kedua alasannya. Kalimat ketiga hanya di penjelasan panjang.",
    ...(category === "grammar" ? { grammar_id: point.id, grammar_ja: point.pattern, grammar_meaning: { id: point.meaning_id }, why_key: "Pilihan 2 menyatakan baru saja terjadi.", why_mine: "Pilihan 1 dipakai untuk saat yang tepat.", why_points: ["Bentuk た di depannya.", "Poin panjang."] } : {}) };
}));
const base = { kind: "practice", status: "submitted", started_at: "2026-12-25T10:00:00Z", submitted_at: "2026-12-25T10:20:00Z", time_limit_seconds: 1800, total_questions: 15, answered: 15, correct_count: 5, level: 1, source: null, estimated_result: null, instant_feedback: false, remaining_seconds: null, breakdown: null, timer: null, config: { ai_analysis: false } };
const SESSIONS = {
  "uji-jlpt": { ...base, id: "uji-jlpt", kind: "mock", mode: "mock", title: "Mock N1", items: items(true),
    timer: { status: "submitted", current: 2, remaining_seconds: null, sections: ["vocab", "grammar_reading", "listening"].map((key) => ({ key, title: key, categories: [], limit_s: 1800, used_s: 1200, remaining_s: 0, status: "done" })) } },
  "uji-jft": { ...base, id: "uji-jft", mode: "exam", title: "JFT Simulation", level: 4, source: "jft", items: items(false) },
  "uji-kelas": { ...base, id: "uji-kelas", mode: "exam", title: "Exam", items: items(false) },
  "uji-kuis": { ...base, id: "uji-kuis", mode: "random", title: "Quiz", instant_feedback: true, items: items(false) },
};

for (const width of [1440, 390]) {
  for (const [id, s] of Object.entries(SESSIONS)) {
    const at = `${id} ${width}`;
    const result = `/${s.timer ? "mock-exam" : "practice"}/session/${id}`;
    const c = await browser.newContext({ viewport: { width, height: 844 }, locale: "id-ID", reducedMotion: "reduce", deviceScaleFactor: OUT ? 2 : 1 });
    c.setDefaultTimeout(20000);
    await c.addInitScript(() => { try { localStorage.setItem("manabi.locale", "id"); } catch { /* about:blank */ } });
    await c.request.post(`${B}/api/v1/auth/login`, login);
    const p = await c.newPage();
    await p.route(/\/practice\/sessions\/uji-/, (r) => r.fulfill({ json: SESSIONS[r.request().url().match(/uji-\w+/)[0]] }));
    const seen = (t) => p.getByTestId(t).filter({ visible: true });
    const path = () => p.evaluate(() => location.pathname + location.search);
    const inLesson = async () => { await p.waitForURL(/from=/); await seen("class-back").waitFor(); await p.waitForTimeout(700); return p.evaluate(() => document.documentElement.hasAttribute("data-class-room")); };
    const near = (t) => seen(t).first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });

    await p.goto(B + result); // langsung dibuka, tanpa halaman lain sebelumnya
    const lessons = seen("result-lessons");
    await lessons.waitFor();
    // Ujian kelas dan kuis membuka satu jawaban salah di samping lembar jawabannya (docs/229), simulasi memakai kartu per pelajaran
    const one = id === "uji-kelas" || id === "uji-kuis";
    const at1 = one ? "q" : "why";
    const NO = { "日本に来た": 1, "約束の": 4, "電車の": 7, "会議は": 10, "どう答え": 13 };
    const show = async (stem) => { if (one) await lessons.getByRole("button", { name: new RegExp(`Kenapa nomor ${NO[stem]} `) }).click(); return one ? seen("result-question").filter({ hasText: stem }) : lessons.getByTestId("why-card").filter({ hasText: stem }).first(); };
    const card = await show("日本に来た");
    await card.getByText("Jawaban benar:").waitFor({ timeout: 8000 }).catch(() => {}); // menunggu bahasa situs terpasang
    const why = await card.innerText();
    ok(/Jawaban benar: 2　ばかり/.test(why) && why.includes(`Memakai pola ${point.pattern}`) && why.includes("Pilihan 2 menyatakan") && why.includes("Poin panjang") === one, `${at}: alasan langsung terbaca di kartu`);
    ok(await card.evaluate((e) => !!(e.querySelector('[data-testid="short-why"]').compareDocumentPosition(e.querySelector('[data-testid="open-lesson"]')) & 4)), `${at}: alasan dulu, pelajaran sesudahnya`);
    // Penjelasan belum tertulis: ditulis jujur, jawaban yang benar tetap terlihat
    if (one) await lessons.getByRole("button", { name: "Kenapa nomor 5 " }).click();
    else await lessons.locator("section, li").filter({ hasText: "約束の" }).first().getByRole("button", { name: "Kenapa nomor", exact: false }).nth(1).click();
    const none = (one ? seen("result-question") : lessons.getByTestId("why-card")).filter({ hasText: "約束の" }).filter({ hasText: "belum ditulis" });
    ok((await none.count()) === 1 && /Jawaban benar: 2　けいやく/.test(await none.innerText()), `${at}: soal tanpa penjelasan ditulis jujur`);
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${at}: tidak bergeser ke samping`);
    if (OUT) await p.screenshot({ path: `${OUT}/${id}-${width}.png`, fullPage: true });

    // Dari kartu: pelajaran, lalu tombol Kembali
    for (const [stem, want] of [["日本に来た", "/grammar/learn"], ["約束の", "/kanji/learn"], ["電車の", s.source ? "/course/jft/vocabulary" : "/vocabulary/learn"], ["会議は", s.source ? "/course/jft/reading" : "/practice/reading/class"], ["どう答え", "/practice/choukai/learning/class"]]) {
      await (await show(stem)).getByTestId("open-lesson").click();
      ok((await inLesson()) && (await path()).startsWith(want), `${at}: ${want} langsung di pelajarannya`);
      if (width === 390 || stem === "日本に来た") await seen("class-back").click();
      else await p.goBack();
      await p.waitForURL(new RegExp(`${result}\\?${at1}=`), { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(500);
      ok((await path()).startsWith(`${result}?${at1}=`) && (await (one ? seen("result-question") : lessons.getByTestId("why-card")).filter({ hasText: stem }).first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })), `${at}: pulang ke kartu yang sama (${await path()})`);
    }

    // Dari soal yang dibuka: penjelasan panjang, pelajaran, lalu kedua cara kembali
    if (one) { await show("日本に来た"); ok((await seen("result-question").count()) === 1 && (await p.evaluate(() => document.documentElement.scrollHeight)) < (width === 390 ? 2600 : 1500), `${at}: satu pembahasan saja, halamannya tidak memanjang`); ok(await seen("result-brief").isVisible() && (width === 390 || await p.evaluate(() => document.querySelector(".rx-done .rx-sheet").getBoundingClientRect().left > document.querySelector(".rx-done .rx-q").getBoundingClientRect().right)), `${at}: lembar jawaban di kanan dengan analisisnya`); }
    else await lessons.getByTestId("why-card").filter({ hasText: "日本に来た" }).first().getByTestId("deeper").click();
    const home = seen("way-home");
    await home.waitFor();
    await home.getByTestId("long-why").locator("summary").click();
    ok(await home.getByText("Kalimat ketiga hanya di penjelasan panjang", { exact: false }).isVisible(), `${at}: penjelasan panjang bisa dibuka`);
    if (OUT) await p.screenshot({ path: `${OUT}/${id}-soal-${width}.png` });
    for (const back of ["tombol Kembali", "browser"]) {
      await home.getByTestId("open-lesson").click();
      await inLesson();
      if (back === "browser") await p.goBack();
      else await seen("class-back").click();
      await home.waitFor().catch(() => {});
      await p.waitForTimeout(700);
      ok((await path()) === `${result}?q=soal-1` && (await home.count()) === 1 && (await near("result-question")), `${at}: ${back} pulang ke soal yang tadi`);
    }
    await p.reload();
    await home.waitFor();
    ok(await home.isVisible(), `${at}: dimuat ulang, soalnya tetap terbuka`);

    // Tautan pelajaran dibuka di tab baru: tidak ada riwayat, tetap pulang ke hasil
    const tab = await c.newPage();
    await tab.route(/\/practice\/sessions\/uji-/, (r) => r.fulfill({ json: s }));
    await tab.goto(B + (await home.getByTestId("open-lesson").getAttribute("href")));
    await tab.waitForLoadState("networkidle"); // tombol dari server baru berfungsi setelah halamannya hidup
    await tab.getByTestId("class-back").filter({ visible: true }).click();
    ok(await tab.waitForURL(`${B}${result}?q=soal-1`).then(() => true, () => false), `${at}: tab baru, Kembali tetap ke hasil`);
    await c.close();
  }
}
await browser.close();
console.log(failed ? `${failed} gagal` : "semua lolos");
process.exit(failed ? 1 : 0);
