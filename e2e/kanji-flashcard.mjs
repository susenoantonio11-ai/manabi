// E2E Kanji Flashcard (docs/167, suara docs/174): halaman awal, tebak, balik sendiri, Lupa yang muncul lagi, hasil, paket 50 kanji, jadwal ulang, jawaban yang gagal
// tersimpan, dan tata letak sampai 360 px. Butuh backend lokal dan akun di E2E_EMAIL dan E2E_PASSWORD. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = "/kanji/flashcard";
const { OUT } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] });
const errors = [];
const login = await browser.newContext();
const entry = await login.request.post(`${B}/api/v1/auth/login`, { data: { identifier: process.env.E2E_EMAIL, email: process.env.E2E_EMAIL, password: process.env.E2E_PASSWORD } });
if (!entry.ok()) throw new Error(`login ${entry.status()}`);
const storageState = await login.storageState();
const open = async (width, lang = "id", height = width < 800 ? 780 : 900) => {
  const ctx = await browser.newContext({ storageState, viewport: { width, height }, hasTouch: width < 800, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(String(e)));
  const look = async (name) => {
    if (name === "awal") await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(250);
    const bad = await p.evaluate(messy, ".kf");
    if (OUT) await p.screenshot({ path: `${OUT}/${name}-${width}-${lang}.png`, fullPage: name === "awal" });
    ok(!bad.length, `${name} ${width} px ${lang} rapi ${bad.join(" | ")}`);
  };
  return { ctx, p, look, at: (id) => p.getByTestId(id) };
};
const api = async (path) => (await login.request.get(`${B}/api/v1/kanji-library/${path}`)).json();
const stateOf = (char) => api(`kanji/${encodeURIComponent(char)}`);
const shown = (at) => at("flashcard").locator("span").innerText();
const dueLater = (k) => new Date(k.srs.due_at) > new Date(Date.now() + 20 * 36e5);

/** Satu putaran sepuluh kartu: kartu ketiga dijawab lupa. */
async function flow() {
  const { ctx, p, at, look } = await open(1440);
  await p.goto(B + PAGE);
  await at("flashcard-stock").waitFor();
  ok((await p.getByTestId("class-back").count()) === 1 && !(await p.getByTestId("sensei-float").count()), "satu tombol Kembali, tanpa chat mengambang");
  await at("flashcard-level-5").click();
  await at("flashcard-source-new").click();
  await at("flashcard-seconds-3").click();
  const packs = (await api("packs?level=5")).filter((x) => !x.material);
  const total = packs.reduce((s, x) => s + x.kanji.length, 0);
  ok(packs.length === Math.ceil(total / 50) && packs.slice(0, -1).every((x) => x.kanji.length === 50), `N5 ${total} kanji dalam ${packs.length} paket`);
  ok(packs.every((x, i) => x.name === `KJ-N5-0${i + 1}`), "paket resmi bernama KJ-N5-01 dan seterusnya");
  const fresh = packs[0].kanji.filter((k) => k.status === "not_started").length;
  const got = packs[0].kanji.filter((k) => k.remembered).length;
  await at("flashcard-pack-KJ-N5-01").click();
  await at("flashcard-source-new").click();
  ok((await at("flashcard-stock").innerText()).includes(`${fresh} di pilihan ini`), "jumlah kartu dari data siswa");
  ok((await at("flashcard-chars").locator("li").count()) === 50 && (await at("flashcard-chars").locator(".is-got").count()) === got, "isi paket terlihat, yang sudah ingat ditandai");
  await look("awal");
  await at("flashcard-start").click();
  const first = await shown(at);
  await look("tebak");
  ok(!(await p.locator(".hm-footer").isVisible().catch(() => false)), "bagian bawah situs disembunyikan selama putaran");
  await at("flashcard-back").waitFor({ timeout: 5000 });
  ok(true, "kartu terbalik sendiri setelah tiga detik");
  await look("jawaban");
  await p.keyboard.press("ArrowRight");
  const chars = [first];
  let forgot = "";
  for (let i = 1; i < 10; i++) {
    ok((await at("flashcard-count").innerText()) === `${i + 1} dari 10`, `kartu ${i + 1} dari 10`);
    chars.push(await shown(at));
    await p.keyboard.press(" ");
    await at("flashcard-back").waitFor();
    if (i === 2) { forgot = chars[2]; await at("flashcard-forgot").click(); } else await at("flashcard-got").click();
  }
  ok(new Set(chars).size === 10, "sepuluh kanji yang berbeda");
  ok((await shown(at)) === forgot && /sisa 1/.test(await at("flashcard-count").innerText()), `kanji yang lupa (${forgot}) muncul lagi`);
  await at("flashcard").click();
  await at("flashcard-got").click();
  await at("flashcard-result").waitFor();
  ok(/9 langsung ingat/.test(await p.locator("h1:visible").innerText()), "hasil memakai jawaban pertama");
  ok((await at("flashcard-tile").count()) === 10 && (await p.locator(".kf-tile.is-no").count()) === 1, "sepuluh kartu, satu yang lupa ditandai");
  await at("flashcard-next").waitFor();
  await at("flashcard-progress").getByText(`Sedang dipelajari ${got + 10}/50`).waitFor();
  ok(true, `kemajuan paket naik dari ${got} ke ${got + 10}`);
  ok(chars.every((c) => packs[0].kanji.some((k) => k.character === c)), "semua kartunya dari KJ-N5-01");
  await look("hasil");
  const [a, b] = await Promise.all([stateOf(first), stateOf(forgot)]);
  ok(a.srs.correct_count === 1 && a.srs.interval_days === 1 && dueLater(a), "Ingat masuk jadwal ulang besok");
  ok(b.srs.incorrect_count === 1 && b.srs.correct_count === 1 && b.status === "learning", "Lupa lalu ingat tersimpan keduanya");

  // Mengulang yang lupa tidak memajukan jadwalnya dua kali
  await at("flashcard-repeat").click();
  await at("flashcard-turn").click();
  ok(/jadwalnya tetap/.test(await at("flashcard-got").innerText()), "kartu yang belum waktunya ditandai jadwalnya tetap");
  await at("flashcard-got").click();
  await at("flashcard-result").waitFor();
  ok((await stateOf(forgot)).srs.correct_count === 1, "jadwalnya memang tidak berubah");
  await at("flashcard-next").click();
  ok(!chars.includes(await shown(at)), "kartu berikutnya bukan kanji yang tadi");

  // Jawaban yang gagal terkirim tidak hilang
  await p.route("**/review", (r) => r.abort());
  const lost = await shown(at);
  await at("flashcard-turn").click();
  await at("flashcard-got").click();
  await at("flashcard-quit").click();
  await at("flashcard-alert").waitFor();
  ok(/1 jawaban belum tersimpan/.test(await at("flashcard-alert").innerText()), "jawaban yang gagal tersimpan diberitahukan");
  await p.unroute("**/review");
  await at("flashcard-alert").getByRole("button").click();
  await at("flashcard-alert").waitFor({ state: "detached" });
  ok((await stateOf(lost)).srs.correct_count === 1, "lalu tersimpan setelah dicoba lagi");

  // Paket yang selesai mendapat tanda, lalu paket berikutnya yang terpilih
  const { ctx: c2, p: p2, at: at2 } = await open(1440);
  await p2.route("**/kanji-library/packs?level=5", async (r) => {
    const res = await r.fetch();
    const all = await res.json();
    all.filter((x) => !x.material)[0].kanji.forEach((k) => Object.assign(k, { status: "learning", remembered: true }));
    await r.fulfill({ response: res, json: all });
  });
  await p2.goto(B + PAGE);
  await at2("flashcard-level-5").click();
  ok(/Selesai/.test(await at2("flashcard-pack-KJ-N5-01").innerText()) && (await at2("flashcard-pack-KJ-N5-01").locator("em").count()) === 1, "paket yang semua kanjinya sudah ingat bertanda Selesai");
  ok((await at2("flashcard-pack-KJ-N5-02").getAttribute("aria-pressed")) === "true", "paket berikutnya langsung terpilih");
  await c2.close();

  // Paket Materi (docs/168): highlight masuk KJ-N4-Materi.01, dimainkan, lalu dikeluarkan lagi
  const n4 = (await api("packs?level=4")).filter((x) => !x.material)[0].kanji.slice(0, 3).map((k) => k.character);
  await at("flashcard-level-4").click();
  await at("flashcard-stock").waitFor();
  if (!(await api("packs?level=4&material=true")).length) ok(/KJ-N4-Materi\.01/.test(await at("flashcard-material-none").innerText()), "belum ada highlight: ditulis cara mengisinya");
  for (const text of n4) await login.request.post(`${B}/api/v1/collect/quick`, { data: { text, context: { selected_text: text } } });
  const word = await (await login.request.post(`${B}/api/v1/collect/quick`, { data: { text: "食べる", context: { selected_text: "食べる" } } })).json();
  await p.reload();
  await at("flashcard-level-4").click();
  await at("flashcard-pack-KJ-N4-Materi.01").click();
  ok((await at("flashcard-chars").locator("li").allInnerTexts()).slice(0, 3).join("").startsWith(n4[0]), "highlight langsung masuk KJ-N4-Materi.01");
  await at("flashcard-source-bookmark").click();
  await look("materi");
  await at("flashcard-start").click();
  ok(n4.includes(await shown(at)) && (await p.locator(".kf-name").innerText()) === "KJ-N4-Materi.01", "kartunya dari paket itu");
  await at("flashcard-quit").click();
  for (const ch of n4) await login.request.post(`${B}/api/v1/kanji-library/kanji/${encodeURIComponent(ch)}/bookmark`, { data: { bookmarked: false } });
  // Kotoba di Vocabulary Flashcard
  await p.goto(`${B}/vocabulary/learn?tab=practice&drill=flashcard&source=material`);
  await at("vocabulary-packs").waitFor();
  ok(word.pack.startsWith("KT-") && (await at("vocabulary-packs").innerText()).includes(word.pack), `kotoba masuk ${word.pack}`);
  await at("vocabulary-packs").getByText(word.pack).click();
  await at("vocabulary-flashcard").waitFor();
  if (OUT) await p.screenshot({ path: `${OUT}/kotoba-1440.png` });
  await p.setViewportSize({ width: 360, height: 740 });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Paket Materi kotoba tanpa geser samping di 360 px");
  await at("vocabulary-packs").scrollIntoViewIfNeeded();
  if (OUT) await p.screenshot({ path: `${OUT}/kotoba-360.png` });
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(B + PAGE);

  // Favorit kosong: tombolnya mati dengan alasan
  await at("flashcard-level-1").click();
  await at("flashcard-pack-all").click();
  await at("flashcard-source-bookmark").click();
  if (!(await api("overview")).levels.find((x) => x.level === 1).bookmarked)
    ok((await at("flashcard-start").isDisabled()) && /favorit/.test(await at("flashcard-stock").innerText()), "pilihan tanpa kartu ditulis alasannya");
  await ctx.close();
}

/** Suara server (docs/174): hanya bacaan di kartu, mulai saat kartunya terbalik, bisa dimatikan, dan jujur kalau servernya mati. */
async function sound() {
  const { ctx, p, at, look } = await open(1440);
  const asked = [];
  await ctx.addInitScript(() => {
    window.played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.played.push(this.buffer.duration); return start.apply(this, a); };
    speechSynthesis.speak = () => window.played.push("perangkat");
  });
  // Tiga detik hening, supaya tes tidak bergantung pada mesin suara. REAL_TTS=1 memakai mesin suara lokal.
  const wav = Buffer.alloc(44 + 48000 * 3);
  wav.write("RIFF", 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24); wav.writeUInt32LE(48000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(wav.length - 44, 40);
  p.on("request", (r) => /\/voice(\?|$)/.test(r.url()) && asked.push(decodeURIComponent(r.url().split("/").at(-2))));
  if (!process.env.REAL_TTS) await p.route(/\/voice(\?|$)/, (r) => r.fulfill({ contentType: "audio/wav", body: wav }));
  await p.route("**/review", (r) => r.abort());
  const played = () => p.evaluate(() => window.played);
  await p.goto(B + PAGE);
  await at("flashcard-stock").waitFor();
  await at("flashcard-source-all").click();
  await at("flashcard-seconds-3").click();
  ok((await at("voice-sources").count()) === 1, "tautan sumber suara tampil");
  await at("flashcard-start").click();
  const first = await shown(at);
  await p.waitForTimeout(800);
  ok(asked.length === 2 && asked[0] === first && !(await played()).length, "suara dua kartu disiapkan selagi menebak, belum berbunyi");
  await at("flashcard-back").waitFor();
  await p.waitForFunction(() => window.played.length === 1);
  ok(true, "bacaan diucapkan sendiri saat kartunya terbalik");
  await look("suara");
  await at("flashcard-listen").click();
  await p.waitForFunction(() => window.played.length === 2);
  ok(asked.length === 2, "tombol suara mengulang tanpa meminta server lagi");
  await at("flashcard-got").click();
  await at("flashcard-sound").click();
  await at("flashcard-turn").click();
  await p.waitForTimeout(600);
  ok((await played()).length === 2, "suara dimatikan: kartu terbalik tanpa bunyi");
  await at("flashcard-listen").click();
  await p.waitForFunction(() => window.played.length === 3);
  ok(!(await played()).includes("perangkat"), "tombolnya tetap bisa ditekan, tidak pernah suara perangkat");
  await p.reload();
  await at("flashcard-start").click();
  ok((await at("flashcard-sound").getAttribute("aria-pressed")) === "false", "pilihan suara diingat");
  // Server suara mati
  await p.unrouteAll();
  await p.route("**/review", (r) => r.abort());
  await p.route(/\/voice(\?|$)/, (r) => r.fulfill({ status: 503, json: {} }));
  await p.reload();
  await at("flashcard-start").click();
  await at("flashcard-sound").click();
  await at("flashcard-turn").click();
  await at("flashcard-silent").waitFor();
  ok(!(await played()).length, "server suara mati: ditulis jujur, tidak dibacakan suara perangkat");
  await look("suara-mati");
  await ctx.close();
}

/** Tampilan di lebar dan bahasa lain, dengan 50 kartu supaya titik kemajuannya paling padat. */
async function sizes(width, lang, height) {
  const { ctx, p, at, look } = await open(width, lang, height);
  await p.route("**/review", (r) => r.abort()); // hanya melihat, jadwal siswa tidak diubah
  await p.goto(B + PAGE);
  await at("flashcard-stock").waitFor();
  await at("flashcard-level-3").click();
  await at("flashcard-pack-all").click();
  await at("flashcard-source-all").click();
  await at("flashcard-amount-50").click();
  await at("flashcard-seconds-0").click();
  await look("awal");
  await at("flashcard-start").click();
  await at("flashcard").waitFor();
  await look("tebak");
  await at("flashcard-turn").click();
  const inside = await at("flashcard-got").boundingBox();
  if (width === 390) ok(inside.y + inside.height <= height, `tombol Ingat terlihat tanpa menggulung (${width} x ${height})`);
  await look("jawaban");
  await at("flashcard-got").click();
  for (let i = 0; i < 12; i++) {
    await at("flashcard-turn").click();
    const bad = await p.evaluate(messy, ".kf");
    if (bad.length) throw new Error(`kartu ${await p.locator(".kf-l").innerText()}: ${bad.join(" | ")}`);
    await at("flashcard-got").click();
  }
  await at("tool-fullscreen").click();
  await look("penuh");
  await at("tool-fullscreen").click();
  await at("flashcard-quit").click();
  // Hasil sepuluh kartu
  await at("flashcard-amount-10").click();
  await at("flashcard-start").click();
  for (let i = 0; i < 12; i++) { await at("flashcard-turn").click(); await at(i === 3 || i === 7 ? "flashcard-forgot" : "flashcard-got").click(); }
  await at("flashcard-result").waitFor();
  await look("hasil");
  await ctx.close();
}

try {
  const run = await Promise.allSettled([flow(), sound(), sizes(1440, "en"), sizes(1024, "ja"), sizes(390, "id", 780), sizes(360, "en", 640), sizes(360, "ja", 640)]);
  const bad = run.filter((x) => x.status === "rejected").map((x) => x.reason);
  bad.forEach((e) => console.error("✗", e.message));
  ok(!bad.length && !errors.length, `semua lulus tanpa error halaman ${errors.join(" | ")}`);
} finally {
  await browser.close();
}
