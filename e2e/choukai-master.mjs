// E2E Choukai Master Class (docs/116): halaman /practice/choukai (panel masuk, gedung lima lantai, bentuk tulis dan ucap, contoh
// belajar dan latihan, dengar tiga kali, hitungan jam mendengar), papan Percakapan Interaktif, lima latihan di tab Latihan,
// alamat lama Choukai Practice, dan sumber suara di /sources. Suara benar-benar diputar, bukan hanya tombolnya yang diperiksa.
// Mengubah data: jalankan di lingkungan lokal, bukan produksi. Butuh akun admin. OUT=folder menyimpan tangkapan layar.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;

const browser = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => {
  localStorage.setItem("manabi.locale", "id");
  // Mencatat suara yang benar-benar berjalan (currentTime maju), bukan hanya diminta
  window.__heard = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.__watched) { this.__watched = true; this.addEventListener("timeupdate", () => this.currentTime > 0.05 && window.__heard.push(this.currentSrc)); }
    return play.call(this);
  };
});
const page = await ctx.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const sounds = [];
page.on("response", (r) => /\/choukai\/.*\.mp3/.test(r.url()) && sounds.push({ url: r.url(), status: r.status(), type: r.headers()["content-type"] }));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");
const get = async (p) => (await page.request.get(`${B}/api/v1/${p}`)).json();
const send = async (p, o) => {
  const r = await page.request.post(`${B}/api/v1/${p}`, o);
  if (!r.ok()) throw new Error(`${p} ${r.status()} ${await r.text()}`);
  return r.json();
};
const text = (id) => page.innerText($(id));
/** Tekan tombol dengar, lalu tunggu suaranya benar-benar berjalan. */
const hear = async (id, name) => {
  await page.evaluate(() => { window.__heard = []; });
  await page.click($(id));
  await page.waitForFunction(() => window.__heard.length > 0);
  ok(true, `${name} terdengar`);
};
await page.request.post(`${B}/api/v1/ai/consent`, { data: { consent: true } });

// Data uji: dua soal 聴解 N3 dengan audio, dipublikasikan ke Learning Materials
const N3 = async () => (await get("learning-materials/catalog?level=3")).materials.filter((m) => m.category_counts.listening);
if (!(await N3()).length) {
  const buffer = readFileSync(new URL("../frontend/public/choukai/g2.mp3", import.meta.url));
  let rid;
  for (const [stem_ja, a, b] of [["女の人は何を作りますか。", "オムレツ", "ホットケーキ"], ["男の人は何を忘れましたか。", "牛乳", "卵"]]) {
    const audio = await send("media/assets/upload", { multipart: { file: { name: `choukai-uji-${Date.now()}.mp3`, mimeType: "audio/mpeg", buffer } } });
    const q = await send("questions", { data: { category: "listening", stem_ja, audio_asset_id: audio.id, options: [{ text_ja: b }, { text_ja: a }], correct_position: 2, explanation: `Jawabannya ${a}.`, verification_status: "verified" } });
    rid = (await get(`question-bank/questions/${q.id}/record`)).record_id;
  }
  await page.request.patch(`${B}/api/v1/question-bank/records/${rid}`, { data: { name: "Choukai uji N3", jlpt_level: 3 } });
  await send("question-bank/transfers", { data: { record_ids: [rid], destination: "learning_material", idempotency_key: `choukai-${Date.now()}` } });
}
ok((await N3()).length > 0, "ada materi choukai N3");

// Halaman program: satu papan hijau, kata di papan bisa didengar
await page.goto(`${B}/practice/choukai`);
await page.waitForSelector($("choukai-hub"));
await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("manabi.choukai.listen")).forEach((k) => localStorage.removeItem(k)));
await page.reload();
await page.waitForSelector($("choukai-door"));
ok((await page.title()).startsWith("Choukai Master Class"), "judul halaman Choukai Master Class");
ok((await page.locator(".avr-chalk").count()) === 1, "hanya satu papan hijau di halaman ini");
ok((await page.getAttribute($("choukai-review"), "data-own")) === "false", "belum pernah mendengar: contoh yang ditandai");
await hear("choukai-door-k0", "kata di papan");

// Gedung: lima lantai, lima suara
for (const [lv, right] of [[5, 1], [4, 2], [3, 0], [2, 1], [1, 2]]) {
  await page.click($(`choukai-floor-${lv}`));
  await hear("choukai-floor-play", `lantai N${lv}`);
  await page.click($(`choukai-floor-option-${(right + 1) % 3}`));
  ok(!/^Benar/.test(await text("choukai-floor-say")), `N${lv}: jawaban salah diminta mendengar lagi`);
  await page.click($(`choukai-floor-option-${right}`));
  ok(/^(Benar|Betul|Tepat)/.test(await text("choukai-floor-say")), `N${lv}: jawaban benar dijelaskan`);
}
ok((await page.innerText($("choukai-credit"))).trim() === "Sumber dan lisensi suara", "keterangan suara cukup satu tautan");
await page.click($("choukai-floor-toggle"));
ok(/何もしない時間/.test(await text("choukai-floor-text")), "teks percakapan baru tampil setelah diminta");
// Suara berhenti saat ditekan lagi, dan lebih pelan saat diminta
await hear("choukai-floor-play", "suara diputar lagi");
await page.click($("choukai-floor-play"));
await page.waitForFunction((s) => document.querySelector(s).dataset.playing === "false", $("choukai-floor-play"));
ok(true, "tombol yang sama menghentikan suara");

// Bentuk tulis dan bentuk ucap
for (const i of [0, 1, 2, 3, 4]) { await page.click($(`choukai-form-${i}`)); await hear("choukai-spoken-both", `pasangan ucapan ${i + 1}`); }

// Contoh belajar dan latihan
const acts = await page.locator("[data-testid^=choukai-act-]").evaluateAll((e) => e.map((x) => x.dataset.testid.slice(12)));
for (const a of acts) { await page.click($(`choukai-act-${a}`)); ok(await page.locator($(`choukai-work-${a}`)).isVisible(), `contoh ${a} terbuka`); }

// Sumber suara di Sumber & Lisensi
await page.goto(`${B}/sources#suara`);
const voices = await page.innerText($("sources-voices"));
for (const x of ["VOICEVOX", "玄野武宏", "冥鳴ひまり", "Supertonic", "LGPL"]) ok(voices.includes(x), `sumber suara menyebut ${x}`);
ok(!/HeyGen|ElevenLabs/i.test(await page.innerText("main")), "layanan berbayar tidak didaftarkan");

// Papan: dengar tiga kali, lalu catatannya tampil di halaman program
await page.goto(`${B}/practice/choukai`);
await page.click($("choukai-enter-room"));
await page.click($("virtual-class-enter")); // halaman depan kelas dulu (docs/121)
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("choukai-live-board"));
await page.waitForFunction(() => document.querySelector("[data-testid=choukai-pass]"));
for (const caught of [[0], [0, 1], [0, 1]]) {
  await hear("choukai-line-0", "kalimat pertama");
  for (const i of [0, 1, 2]) { const m = page.locator($(`choukai-mark-${i}`)); if (((await m.getAttribute("aria-pressed")) === "true") !== caught.includes(i)) await m.click(); }
  await page.click($("choukai-save-pass"));
}
await page.waitForSelector($("choukai-passes-done"));
ok(true, "tiga kali mendengar tersimpan");
if (OUT) await page.screenshot({ path: `${OUT}/papan-selesai.png`, fullPage: true });
for (;;) {
  const step = await page.getAttribute($("choukai-live-board"), "data-step");
  if (OUT) await page.screenshot({ path: `${OUT}/papan-${step}.png` });
  if (step === "shadow") await hear("choukai-shadow-play", "kalimat untuk ditirukan");
  if (!(await page.locator($("choukai-board-next")).count())) break;
  await page.click($("choukai-board-next"));
  await page.waitForFunction(([s, x]) => document.querySelector(s).dataset.step !== x, [$("choukai-live-board"), step]);
}
ok(await page.locator($("choukai-board-next-talk")).isVisible(), "langkah terakhir menawarkan percakapan berikutnya");
await page.goto(`${B}/practice/choukai`);
await page.waitForSelector(`${$("choukai-review")}[data-own=true]`);
ok((await page.locator($("choukai-missed-line")).count()) === 1, "satu kalimat yang belum tertangkap tampil");
await hear("choukai-missed-line", "kalimat yang terlewat");
ok(new URL(await page.getAttribute($("choukai-enter-room"), "href"), B).searchParams.get("talk") === "clinic", "pelajaran berikutnya pindah ke percakapan kedua");
const plan = new URL(await page.getAttribute($("choukai-plan"), "href"), B);
ok(/^\d{4}-\d\d-\d\d$/.test(plan.searchParams.get("exam")), "tanggal selesai diteruskan ke Study Planner");

// Tab Latihan: alamat lama, soal dengan audio, naskah setelah menjawab
const mat = (await N3())[0].material_id ?? (await N3())[0].id;
await page.goto(`${B}/practice/choukai/practice?level=3&material=${mat}&q=2`);
await page.waitForURL((x) => x.pathname === "/practice/choukai/learning/class");
const u = new URL(page.url());
ok(u.pathname === "/practice/choukai/learning/class" && u.searchParams.get("drill") === "exam", `Choukai Practice lama dialihkan ke ${u.pathname}${u.search}`);
await page.waitForSelector($("dokkai-option"));
const restart = page.locator($("listening-exam-restart"));
if (await restart.count()) { await restart.click(); await page.waitForFunction(() => /^0 dari/.test(document.querySelector("[data-testid=listening-exam-progress]")?.textContent ?? "")); }
ok((await page.locator(`${$("dokkai-feedback")}, ${$("listening-exam-script")}`).count()) === 0, "kunci dan naskah belum tampil");
await page.waitForFunction(() => document.querySelector("[data-testid=clip-play]")?.disabled === false);
await hear("clip-play", "audio soal");
if (OUT) await page.screenshot({ path: `${OUT}/soal.png`, fullPage: true });
await page.locator($("dokkai-option")).nth(1).click();
await page.waitForSelector($("dokkai-feedback"));
ok(/Jawabannya/.test(await text("dokkai-feedback")), "pembahasan tampil setelah menjawab");
await page.click($("listening-exam-level-jft"));
await page.waitForSelector($("listening-exam-empty"));
ok(true, "JFT tanpa materi: status kosong yang jujur");

// Jawab cepat, dikte angka, flashcard
await page.click($("choukai-drill-quick"));
await hear("choukai-quick-play", "jawab cepat");
let n = 0;
while (!(await page.locator($("choukai-quick-result")).count())) {
  await page.click($("choukai-quick-0"));
  await page.locator(`${$("choukai-quick")} .is-right`).waitFor();
  n++;
  await page.click($("choukai-quick-next"));
}
ok(n >= 5 && (await text("choukai-quick-result")).includes(String(n)), `${n} nomor jawab cepat sampai hasil`);
await page.click($("choukai-drill-numbers"));
await page.waitForSelector($("choukai-numbers"));
await page.click($("choukai-key-1"));
ok((await text("choukai-typed")).includes("1"), "angka yang diketik tampil");
await page.click($("choukai-numbers-show"));
ok(await page.locator($("choukai-numbers-next")).isEnabled(), "jawaban angka bisa dibuka lalu lanjut");
await page.click($("choukai-drill-flashcard"));
await page.waitForSelector(`${$("vocabulary-card-listen")}, ${$("vocabulary-flashcard")}`);
ok(true, "flashcard terbuka");

ok(sounds.length >= 10 && sounds.every((s) => [200, 206, 304].includes(s.status) && (s.status === 304 || s.type === "audio/mpeg")), `${sounds.length} permintaan suara berhasil sebagai audio/mpeg`);

// Bagian copyright sama dengan halaman lain
const footer = async (path) => { await page.goto(`${B}${path}`); await page.waitForSelector("footer"); return page.evaluate(() => [...document.querySelectorAll("footer")].at(-1).innerText); };
ok((await footer("/practice/choukai")) === (await footer("/kanji")), "bagian copyright sama dengan /kanji");

// Tampilan rapi di komputer dan ponsel, tiga bahasa
const L = "/practice/choukai/learning/class";
const views = [["/practice/choukai", "choukai-hub", "hub"], [`${L}?talk=clinic&view=class&tab=class`, "choukai-talk-lesson", "kelas"], [`${L}?talk=clinic&room=board&step=form`, "choukai-live-board", "papan"], [`${L}?tab=practice&drill=quick`, "choukai-quick", "cepat"], [`${L}?tab=practice&drill=numbers`, "choukai-numbers", "angka"], [`${L}?tab=practice&drill=exam&exam=3`, "dokkai-option", "ujian"], ["/sources", "sources-voices", "sumber"]];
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
      await p.waitForTimeout(700);
      const r = await p.evaluate(() => ({
        over: document.documentElement.scrollWidth - innerWidth,
        raw: (document.body.innerText.match(/(choukaiEco|kanjiEco|dokkai|classDash)\.\w+|\{\w+\}/g) ?? []).join(),
        red: [...document.querySelectorAll("main *")].filter((e) => [...e.childNodes].some((x) => x.nodeType === 3 && x.data.trim())).filter((e) => { const [a, b, c] = getComputedStyle(e).color.match(/\d+/g).map(Number); return a > 150 && b < 90 && c < 90; }).length,
      }));
      ok(r.over <= 0 && r.red === 0 && !r.raw, `${lang} ${name} (${w}px) rapi ${JSON.stringify(r)}`);
      if (name === "hub") {
        const opts = await p.locator("[data-testid^=choukai-floor-option-] span").evaluateAll((e) => e.map((x) => [x.textContent, x.translate]));
        ok(opts.length === 3 && opts.every(([x, tr]) => /[ぁ-んァ-ン一-龯]/.test(x) && !tr), `${lang} opsi jawaban bahasa Jepang dan tidak diterjemahkan`);
      }
      if (OUT) await p.screenshot({ path: `${OUT}/${name}-${lang}-${w}.png`, fullPage: true });
    }
  }
  await c.close();
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
