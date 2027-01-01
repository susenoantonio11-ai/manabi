// Halaman Persiapan per kategori (docs/129): analisis tanpa pengaturan (docs/231), mulai dari Smart Exam Room, sesi di Ruang Belajar,
// pembahasan, pulang ke halamannya, tamu, contoh yang ditandai contoh, tiga bahasa, dan tidak ada tulisan bertumpuk sampai 360 px.
// Butuh akun admin lokal. Soal ujinya dibuat sendiri lalu ditayangkan di N3. BASE_URL, OUT, ONLY=real|look opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
const ONLY = process.env.ONLY || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const browser = await chromium.launch();
const open = async (W, lang, signedIn = true) => {
  const c = await browser.newContext({ viewport: { width: W, height: W < 700 ? 800 : 900 }, locale: "id-ID", reducedMotion: "reduce", hasTouch: W < 700, deviceScaleFactor: OUT ? 2 : 1 });
  c.setDefaultTimeout(20000);
  await c.addInitScript((l) => { try { localStorage.setItem("manabi.locale", l); } catch { /* halaman kosong */ } }, lang);
  if (signedIn) await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  const p = await c.newPage();
  p.on("pageerror", (e) => ok(false, `kesalahan halaman: ${String(e).slice(0, 200)}`));
  const api = async (path, data) => { const r = data ? await c.request.post(`${B}/api/v1/${path}`, { data }) : await c.request.get(`${B}/api/v1/${path}`); if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`); return r.json(); };
  return { c, p, t: (x) => p.getByTestId(x).filter({ visible: true }), api };
};
const shot = async (p, name) => { if (!OUT) return; await p.addStyleTag({ content: "[class*=float]{visibility:hidden!important}" }); await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); };
const prepOf = (api, level = 3) => api(`practice/prep?exam=jlpt&level=${level}`);
const count = (r) => r.alone + r.helped + r.again + r.fresh;

// ------------------------------------------------------------------ soal uji
const SEED = {
  grammar: [["fill_blank", 24], ["sentence_order", 8], ["text_grammar", 6]], kanji: [["kanji_reading", 14], ["orthography", 9]],
  vocabulary: [["context", 13], ["usage", 6]], reading: [["comprehension", 6], ["info_retrieval", 3]],
};
const TEXT = {
  grammar: ["先生が丁寧に教えてくださった（　　）、試験に合格できました。", ["おかげで", "せいで", "くせに", "わりに"], ["berkat, hasil yang baik", "gara-gara, hasil yang buruk", "padahal, untuk mencela", "meskipun, tidak sebanding"]],
  kanji: ["毎朝、電車で通勤しています。", ["つうきん", "つきん", "とおきん", "つうぎん"], ["bunyi panjang う tetap ada", "bunyi panjangnya hilang", "ini cara baca kun", "きん tidak berubah di kata ini"]],
  vocabulary: ["駅の前はいつも人で（　　）しています。", ["混雑", "渋滞", "満員", "行列"], ["penuh orang", "hanya untuk kendaraan", "tidak dipakai dengan しています", "antrean"]],
  reading: ["それは何ですか。", ["早く寝ること", "朝の散歩", "仕事の後の運動", "友だちと話すこと"], ["tidak disebut", "ada di kalimat sebelum それ", "tidak disebut", "tidak disebut"]],
};
const PASSAGE = "健康のために、私は毎日続けていることがあります。それは朝の散歩です。近くの川に沿って三十分ほど歩くと、頭がすっきりします。雨の日は休みますが、それでも一年で二百日以上歩きました。";
const main = await open(1440, "id");
if (!(await prepOf(main.api)).rows.some((r) => r.mondai === "文の文法２" && count(r) >= 8)) {
  let last;
  for (const [category, types] of Object.entries(SEED)) for (const [question_type, n] of types) for (let i = 0; i < n; i++) {
    const [stem_ja, options, why] = TEXT[category];
    last = await main.api("questions", { category, question_type, stem_ja: `${stem_ja}${"　".repeat(i)}`, target_text: category === "kanji" ? "通勤" : null, passage_ja: category === "reading" ? PASSAGE : null, options: options.map((text_ja) => ({ text_ja })), correct_position: category === "reading" ? 2 : 1, explanation: why.join(". ") });
  }
  const { record_id } = await main.api(`question-bank/questions/${last.id}/record`);
  await main.c.request.patch(`${B}/api/v1/question-bank/records/${record_id}`, { data: { name: "Soal uji N3", jlpt_level: 3 } });
  await main.api("question-bank/transfers", { record_ids: [record_id], destination: "learning_material", idempotency_key: `prep-${Date.now()}` });
}

if (!ONLY || ONLY === "real") {
  const { p, t, api } = main;
  const before = await prepOf(api);
  const of = (d, cat) => d.rows.filter((r) => r.category === cat);
  // Pengaturan soal hanya ada di Smart Exam Room (docs/231), dan pintunya langsung membuka soal
  await p.goto(`${B}/exam/prep?exam=jlpt&level=3&class=grammar`);
  await t("prep-page").waitFor();
  ok(!(await p.locator("[data-testid=rules-panel], .vs, .pp-sheet").count()), "halaman analisis tanpa pengaturan soal");
  await t("prep-start").click();
  await t("setup-start").waitFor();
  ok(/type=prep/.test(p.url()), "Kerjakan soal menuju kartu Persiapan");
  await p.goto(`${B}/exam?type=prep&exam=jlpt&level=3&category=grammar&count=10`);
  await p.waitForFunction(() => /^10 /.test(document.querySelector("[data-testid=setup-got]")?.textContent ?? ""));
  ok(true, "banyaknya soal dari tautan terbawa");
  // Sesi di Ruang Belajar
  await p.locator("button[data-testid=setup-start]:not([disabled])").click();
  await t("study-question").waitFor();
  ok(/\/exam\/study/.test(p.url()), "tombol mulai langsung membuka soal");
  const heads = await p.locator(".rb-numbers h3").allInnerTexts();
  ok(heads.join() === "文の文法１,文の文法２,文章の文法", `nomor dikelompokkan: ${heads}`);
  ok((await p.locator(".rb-side:visible > :last-child").getAttribute("data-testid")) === "study-board" && !(await p.locator(".rb-tabs:visible").count()), "papan Smart Classroom paling bawah, tanpa tab kelas");
  await shot(p, "ruang");
  const sent = [];
  p.on("request", (r) => r.url().endsWith("/answers") && sent.push(r.postDataJSON()));
  await t("study-option-2").click();
  await t("study-outcome").waitFor();
  await p.waitForTimeout(500);
  await t("study-next").click();
  await t("study-option-4").click();
  await t("study-outcome").waitFor();
  // Kunci soal uji tidak sama di semua paket: teruskan sampai ada satu yang salah
  for (let i = 0; i < 6 && (await p.locator('[data-testid=study-outcome][data-state="again"]:visible').count()) === 0; i++) { await t("study-next").click(); await t("study-outcome").waitFor({ state: "detached" }); await t("study-option-3").click(); await t("study-outcome").waitFor(); }
  ok(sent.length >= 2 && sent.every((x) => x.time_spent_ms > 0), "waktu mengerjakan dikirim bersama jawaban");
  await t("study-result").click();
  await t("done-prep").click();
  await t("prep-page").waitFor();
  // Next menyimpan halaman sebelumnya tersembunyi di DOM, jadi yang diperiksa hanya yang terlihat
  await p.waitForFunction(() => { const e = [...document.querySelectorAll('[data-testid="prep-misses"]')].find((x) => x.offsetParent); return e && !e.dataset.sample && e.querySelector('[data-testid="miss-open"]'); });
  const after = await prepOf(api);
  ok(of(after, "grammar").reduce((a, r) => a + r.again, 0) > 0 && (await t("prep-analysis").getAttribute("data-sample")) === null, "analisis dari jawaban siswa, bukan contoh");
  ok(/Salah \d+ dari \d+/.test(await t("prep-picks").innerText()), "pasangan yang tertukar terbaca");
  // Pembahasan
  ok((await p.locator(".pp-options .is-key").count()) === 1 && (await p.locator(".pp-options .is-mine").count()) === 1, "pembahasan: jawabanmu dan jawaban benar");
  await t("miss-hiragana").click();
  ok(await p.locator(".pp-miss.is-plain").count() === 1, "togel hiragana");
  await t("miss-hiragana").click();
  // Ukuran huruf di pembahasan: 100%, 125%, 150%, lalu kembali
  const size = () => p.locator(".pp-options b:visible").first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  while ((await t("miss-font").getAttribute("aria-pressed")) === "true") await t("miss-font").click();
  const s0 = await size(); await t("miss-font").click(); const s1 = await size(); await t("miss-font").click(); const s2 = await size(); await t("miss-font").click();
  ok(Math.abs(s1 / s0 - 1.25) < 0.02 && Math.abs(s2 / s0 - 1.5) < 0.02 && (await size()) === s0, `pembahasan: ukuran huruf membesar ${s0} ${s1} ${s2}`);
  ok(!(await p.locator(".pp-miss .rb-ln .rb-say").count()), "pembahasan: tidak ada ikon suara di setiap baris");
  await t("miss-dict").click();
  await t("miss-dict-panel").waitFor();
  await t("miss-dict").click();
  await t("miss-break").click();
  await t("study-break").waitFor();
  await t("miss-ask").click();
  await p.locator(".rb-ask .mss-chat").waitFor();
  await t("miss-ask").click();
  await p.waitForTimeout(800);
  await shot(p, "grammar-1440");
  // Latih pasangannya, lalu kembali
  const n = Number((await t("prep-drill").first().innerText()).match(/\d+/)[0]);
  await t("prep-drill").first().click();
  await t("study-question").waitFor();
  ok((await p.locator(".rb-numbers ol button").count()) === n, `latih ${n} soal ini`);
  await t("class-back").first().click();
  await t("prep-page").waitFor();
  ok(/class=grammar/.test(p.url()), "Kembali pulang ke halaman persiapan");
  // Ulangi satu soal sampai hijau
  const key = await p.locator(".pp-options li").evaluateAll((l) => l.findIndex((x) => x.classList.contains("is-key")) + 1);
  await t("miss-redo").click();
  await t("study-question").waitFor();
  const q = await t("study-question").getAttribute("data-question");
  await t(`study-option-${key}`).click();
  await t("study-outcome").waitFor();
  const last = await api(`practice/prep/misses?exam=jlpt&level=3&category=grammar&limit=100`);
  ok(!last.items.some((i) => i.question_id === q), "dijawab benar = keluar dari daftar yang perlu diulang");
  // Pernah salah dan paling lemah
  for (const x of ["kanji", "vocabulary", "reading"]) {
    const r = await api("practice/prep/session", { exam: "jlpt", level: 3, take: of(after, x).map((m) => ({ category: x, mondai: m.mondai, count: 3 })) });
    const z = await api(`practice/sessions/${r.session_id}`);
    for (const [i, it] of z.items.entries()) await api(`practice/sessions/${z.id}/answers`, { question_id: it.question_id, option_id: it.options[i % 3 ? 0 : x === "reading" ? 0 : 1].id, time_spent_ms: 60000 + i * 40000 });
  }
  await p.goto(`${B}/exam/prep?exam=jlpt&level=3&class=grammar`);
  await t("prep-tab-all").click();
  await p.waitForURL(/class=all/);
  await p.waitForTimeout(1500);
  ok(/全科目/.test(await p.locator("h1:visible").innerText()), "memilih Semua membuka analisis semua kelas");
  await shot(p, "semua-1440");
  await t("prep-start").click();
  await p.locator("button[data-testid=setup-start]:not([disabled]):visible").click();
  await t("study-question").waitFor();
  ok(/^Semua kelas N3/.test((await p.locator("h1:visible").getAttribute("title")) ?? "") && /class=all/.test(p.url()), "sesi semua kelas");
  await t("study-lesson").click();
  await p.waitForURL(/from=/);
  await t("class-back").first().waitFor();
  await p.waitForTimeout(1500);
  await t("class-back").first().click();
  await t("study-question").waitFor();
  ok(/class=all/.test(p.url()), "pulang dari pelajaran ke sesi semua kelas");
  await p.goto(`${B}/exam/prep?exam=jlpt&level=3&class=grammar`);
  await t("prep-class").click();
  await p.waitForURL(/from=/);
  await t("class-back").first().waitFor();
  await p.waitForTimeout(1500);
  await t("class-back").first().click();
  await t("prep-page").waitFor();
  ok(true, "pulang dari Smart Classroom ke halaman persiapan");
}
// ------------------------------------------------------------------ tamu dan rapi di semua layar
if (!ONLY || ONLY === "look") {
  // Selalu ada satu soal salah per kelas, supaya kartu pembahasan ikut diperiksa walau tes ini sudah sering dijalankan
  const { rows } = await prepOf(main.api);
  for (const x of ["grammar", "kanji", "vocabulary", "reading"]) {
    const { session_id } = await main.api("practice/prep/session", { exam: "jlpt", level: 3, take: [{ category: x, mondai: rows.find((r) => r.category === x).mondai, count: 1 }] });
    const z = await main.api(`practice/sessions/${session_id}`);
    await main.api(`practice/sessions/${z.id}/answers`, { question_id: z.items[0].question_id, option_id: z.items[0].options[x === "reading" ? 0 : 1].id, time_spent_ms: 9000 });
  }
  const guest = await open(390, "id", false);
  await guest.p.goto(`${B}/exam/prep?exam=jlpt&level=3&class=grammar`);
  await guest.t("prep-sample-note").waitFor();
  ok(/^\/exam\?type=prep/.test(await guest.t("prep-start").getAttribute("href")) && (await guest.t("prep-misses").getAttribute("data-sample")) === "true", "tamu: contoh ditandai, tombolnya menuju kartu Persiapan");
  await guest.c.close();
  const tour = async (W, lang, list) => {
    const { c, p, t } = await open(W, lang);
    await p.route("**/study/reader", async (r) => { const q = r.request().postDataJSON(); if (!q.translate) return r.continue(); const j = await (await r.fetch({ postData: JSON.stringify({ ...q, translate: false }) })).json(); j.sentences.forEach((s) => (s.translation = "Terjemahan contoh yang cukup panjang untuk satu kalimat di ponsel")); j.translated = true; await r.fulfill({ json: j }); });
    for (const [name, query] of list) {
      await p.goto(`${B}/exam/prep?${query}`);
      await p.waitForFunction(() => document.querySelector('[data-testid="prep-bars"] li') && document.querySelector('[data-testid="prep-misses"] .pp-row'));
      if ((await t("miss-translate").getAttribute("aria-pressed")) !== "true") await t("miss-translate").click();
      await p.waitForTimeout(1200);
      const m = await p.evaluate(messy, ".pp");
      ok(!m.length, `${name} ${W} ${lang}: rapi ${m.join(" | ")}`);
      await shot(p, `${name}-${W}-${lang}`);
    }
    await c.close();
  };
  const real = ["grammar", "kanji", "vocabulary", "reading", "all"].map((x) => [x, `exam=jlpt&level=3&class=${x}`]);
  const sample = [["contoh-choukai", "exam=jlpt&level=1&class=listening"], ["contoh-reading", "exam=jlpt&level=1&class=reading"], ...["vocabulary", "grammar", "listening", "reading"].map((x) => [`jft-${x}`, `exam=jft&class=${x}`])];
  await Promise.all([tour(360, "id", [...real, ...sample]), tour(360, "en", [...real, ...sample]), tour(360, "ja", [...real, ...sample])]);
  await Promise.all([tour(1440, "id", [...real, ...sample]), tour(820, "en", real), tour(1024, "ja", [...real, ...sample])]);
}
await main.c.close();
await browser.close();
if (failed) { console.log(`${failed} gagal`); process.exit(1); }
