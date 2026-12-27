// E2E Vocabulary Flashcard (docs/171): halaman awal, tiga arah kartu, suara, 12 bahasa arti, Lupa yang muncul lagi, hasil, paket KT-N5-01 dan Paket Materi,
// jadwal ulang yang sama dengan kelasnya, jawaban yang gagal tersimpan, dan tata letak sampai 360 px. Mendaftarkan akun baru, jadi jalankan di
// lingkungan lokal dengan AI_PROVIDER=mock dan seed. Suaranya diperiksa bila TTS_URL terpasang. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = "/vocabulary/flashcard";
const { OUT } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] });
const errors = [];
const stamp = `${Date.now()}-${process.pid}`;
const student = async (name) => {
  const ctx = await browser.newContext();
  const call = async (method, path, data) => {
    const r = await ctx.request[method](`${B}/api/v1/${path}`, data && { data });
    if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`);
    return r.json();
  };
  await call("post", "auth/register", { email: `kartu-${name}-${stamp}@example.com`, password: "Password123", display_name: "Uji Kartu" });
  await call("post", "programs/enroll", { program: "jlpt", full_name: "Uji Kartu", target_level: "N5", password: "Password123" });
  return { state: await ctx.storageState(), get: (path) => call("get", path), post: (path, data) => call("post", path, data) };
};
const open = async (user, width, { lang = "id", height = width < 800 ? 780 : 900, saved = {} } = {}) => {
  const ctx = await browser.newContext({ storageState: user.state, viewport: { width, height }, hasTouch: width < 800, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript((x) => { for (const k in x) if (!localStorage.getItem(k)) localStorage.setItem(k, x[k]); }, { "manabi.locale": lang, ...saved });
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
const shown = (at) => at("flashcard").locator("[lang=ja]").first().innerText();
const official = async (user, level) => (await user.get(`vocab/flashcard/packs?level=${level}`)).filter((x) => !x.material);
/** Pilihan di perangkat, supaya halaman langsung terbuka dengan arah kartu ini. */
const picks = (way, seconds = 0) => ({ "manabi.vocab.flashcard": JSON.stringify({ amount: 10, seconds, way }) });

/** Satu putaran sepuluh kartu: kartu ketiga dijawab lupa. */
async function flow() {
  const user = await student("putaran");
  const { ctx, p, at, look } = await open(user, 1440);
  await p.goto(B);
  await p.getByTestId("lp-explore").first().click();
  await p.getByTestId("lp-menu-vocabCards").click();
  await at("flashcard-stock").waitFor();
  ok(new URL(p.url()).pathname === PAGE, "menu Jelajahi membuka halamannya");
  ok((await at("class-back").count()) === 1 && !(await at("sensei-float").count()), "satu tombol Kembali, tanpa chat mengambang");
  ok((await at("source-link").count()) > 0 && (await at("voice-sources").count()) === 1, "tautan sumber isi dan suara ada");
  const packs = await official(user, 5);
  const total = packs.reduce((s, x) => s + x.items.length, 0);
  ok(packs.length === Math.ceil(total / 50) && packs.every((x, i) => x.name === `KT-N5-${String(i + 1).padStart(2, "0")}`), `N5 ${total} kata dalam ${packs.length} paket, KT-N5-01 dan seterusnya`);
  ok((await at("flashcard-chars").locator("li").count()) === 50 && /50 kata, 50 di pilihan ini/.test(await at("flashcard-stock").innerText()), "isi paket dan jumlahnya dari data siswa");
  ok(/KT-N5-Materi\.01/.test(await at("flashcard-material-none").innerText()), "belum ada highlight: ditulis cara mengisinya");
  await at("flashcard-seconds-3").click();
  await look("awal");
  await at("flashcard-start").click();
  const first = await shown(at);
  ok((await p.locator(".kf-name").innerText()) === "KT-N5-01, Jepang ke arti", "nama paket dan arah kartunya tertulis");
  await look("tebak");
  await at("flashcard-back").waitFor({ timeout: 5000 });
  ok(true, "kartu terbalik sendiri setelah tiga detik");
  await look("jawaban");
  await p.keyboard.press("ArrowRight");
  const words = [first];
  let examples = 0;
  for (let i = 1; i < 10; i++) {
    ok((await at("flashcard-count").innerText()) === `${i + 1} dari 10`, `kartu ${i + 1} dari 10`);
    words.push(await shown(at));
    await p.keyboard.press(" ");
    await at("flashcard-back").waitFor();
    if (await at("flashcard-example").count()) {
      examples++;
      if (!(await at("flashcard-example").locator("mark").count())) console.log(`  contoh tanpa tanda: ${words[i]}`);
    }
    await at(i === 2 ? "flashcard-forgot" : "flashcard-got").click();
  }
  ok(new Set(words).size === 10 && examples > 0, `sepuluh kata yang berbeda, ${examples} dengan contoh kalimat`);
  ok((await shown(at)) === words[2] && /sisa 1/.test(await at("flashcard-count").innerText()), `kata yang lupa (${words[2]}) muncul lagi`);
  await at("flashcard").click();
  await at("flashcard-got").click();
  await at("flashcard-result").waitFor();
  ok(/9 langsung ingat/.test(await p.locator("h1:visible").innerText()) && (await at("flashcard-tile").count()) === 10 && (await p.locator(".kf-tile.is-no").count()) === 1, "hasil memakai jawaban pertama, yang lupa ditandai");
  await at("flashcard-progress").getByText("Sedang dipelajari 10/50").waitFor();
  await look("hasil");
  const played = (await official(user, 5))[0].items.filter((x) => x.remembered);
  ok(played.length === 10 && played.every((x) => words.some((w) => x.text.startsWith(w) || w === x.text)), "kemajuan paket tersimpan di server");
  const one = await user.get(`vocab/words/${played.find((x) => x.text === words[2]).key}`);
  ok(one.srs.incorrect_count === 1 && one.srs.correct_count === 1 && new Date(one.srs.due_at) > new Date(Date.now() + 20 * 36e5), "Lupa lalu ingat masuk jadwal ulang yang sama dengan kelasnya");

  // Mengulang yang lupa tidak memajukan jadwalnya dua kali
  await at("flashcard-repeat").click();
  await at("flashcard-turn").click();
  ok(/jadwalnya tetap/.test(await at("flashcard-got").innerText()), "kartu yang belum waktunya ditandai jadwalnya tetap");
  await at("flashcard-got").click();
  await at("flashcard-result").waitFor();
  ok((await user.get(`vocab/words/${one.vocabulary_id}`)).srs.correct_count === 1, "jadwalnya memang tidak berubah");
  await at("flashcard-next").click();
  ok(!words.includes(await shown(at)), "kartu berikutnya bukan kata yang tadi");

  // Jawaban yang gagal terkirim tidak hilang
  await p.route("**/study/grade", (r) => r.abort());
  await at("flashcard-turn").click();
  await at("flashcard-got").click();
  await at("flashcard-quit").click();
  await at("flashcard-alert").waitFor();
  ok(/1 jawaban belum tersimpan/.test(await at("flashcard-alert").innerText()), "jawaban yang gagal tersimpan diberitahukan");
  await p.unroute("**/study/grade");
  await at("flashcard-alert").getByRole("button").click();
  await at("flashcard-alert").waitFor({ state: "detached" });
  ok((await official(user, 5))[0].items.filter((x) => x.remembered).length === 11, "lalu tersimpan setelah dicoba lagi");

  // Dari kartu ke pelajarannya
  const lesson = await at("flashcard-pack-KT-N5-01").count() && one.vocabulary_id;
  await p.goto(`${B}/vocabulary/learn?word=${lesson}`);
  await p.locator(`text=${words[2]}`).first().waitFor();
  ok(true, "tautan pelajaran membuka katanya");
  await ctx.close();
}

/** Paket Materi (docs/168): highlight masuk KT-…-Materi.01, dan pilihan yang kosong ditulis alasannya. */
async function material() {
  const user = await student("materi");
  const word = await user.post("collect/quick", { text: "食べる", context: { selected_text: "食べる" } });
  const outside = await user.post("collect/quick", { text: "ググる", context: { selected_text: "ググる" } });
  const { ctx, p, at, look } = await open(user, 1440);
  await p.goto(B + PAGE);
  await at("flashcard-stock").waitFor();
  await at(`flashcard-level-${/N(\d)/.exec(word.pack)[1]}`).click();
  await at(`flashcard-pack-${word.pack}`).click();
  ok((await at("flashcard-chars").innerText()).includes("食べる"), `highlight langsung masuk ${word.pack}`);
  await at("flashcard-source-all").click();
  await look("materi");
  await at("flashcard-start").click();
  ok((await shown(at)) === "食べる", "kartunya dari paket itu");
  await at("flashcard-quit").click();
  if (outside.pack?.includes("Luar")) {
    await at("flashcard-level-0").click();
    await at(`flashcard-pack-${outside.pack}`).waitFor();
    await at("flashcard-start").click();
    ok((await shown(at)) === "ググる", `kata di luar daftar level masuk ${outside.pack}`);
    await at("flashcard-turn").click();
    ok(/tab=material&word=/.test(await at("flashcard-lesson").getAttribute("href")), "kata di luar database dibuka sebagai pencarian");
    await at("flashcard-got").click();
    await at("flashcard-result").waitFor();
    ok((await user.get("vocab/flashcard/packs?level=0&material=true"))[0].items[0].remembered, "jawabannya tersimpan di kartunya");
    await at("flashcard-quit").click();
  }
  await at("flashcard-level-1").click();
  await at("flashcard-source-due").click();
  ok((await at("flashcard-start").isDisabled()) && /perlu diulang/.test(await at("flashcard-stock").innerText()), "pilihan tanpa kartu ditulis alasannya");
  await ctx.close();
}

/** Bahasa arti: 12 tombol di halaman awal dan pemilih kecil di kartunya, keduanya satu pilihan yang diingat. */
async function language() {
  const user = await student("bahasa");
  const { ctx, p, at, look } = await open(user, 1440, { saved: picks("meaning") });
  await p.goto(B + PAGE);
  await at("flashcard-stock").waitFor();
  const langs = p.locator("[data-testid^=flashcard-lang-]");
  ok((await langs.count()) === 12 && (await at("flashcard-lang-id").getAttribute("aria-pressed")) === "true", "dua belas bahasa, awalnya bahasa situs");
  await at("flashcard-lang-my").click();
  await at("flashcard-start").click();
  await at("flashcard").locator("[lang=my]").waitFor();
  ok(!(await at("flashcard").locator("[lang=ja]").count()), "Arti ke Jepang: kartunya tidak membocorkan kata Jepangnya");
  await look("arti");
  await at("flashcard-turn").click();
  ok((await at("flashcard-meaning").locator("[lang=my]").count()) === 1 && /AI/.test(await at("flashcard-meaning").innerText()), "arti dalam bahasa pilihan, terjemahan AI ditandai");
  await at("flashcard-back").getByTestId("meaning-lang").selectOption("en");
  await at("flashcard-meaning").locator("[lang=en]").waitFor();
  await at("flashcard-quit").click();
  ok((await at("flashcard-lang-en").getAttribute("aria-pressed")) === "true", "bahasa yang diganti di kartu ikut berubah di halaman awal");
  await p.reload();
  await at("flashcard-stock").waitFor();
  ok((await at("flashcard-lang-en").getAttribute("aria-pressed")) === "true" && (await at("flashcard-way-meaning").getAttribute("aria-pressed")) === "true", "bahasa dan arah kartu diingat di perangkat");
  await ctx.close();
}

/** Dengar ke arti: katanya diputar suara server, waktunya baru jalan sesudahnya, dan suara mati ditulis jujur. */
async function sound() {
  const user = await student("suara");
  const { available } = await user.get("study/tts/status");
  const { ctx, p, at, look } = await open(user, 390, { saved: picks("listen", 3) });
  const asked = [];
  p.on("request", (r) => r.url().endsWith("/study/tts") && asked.push(r.postDataJSON()));
  await p.goto(B + PAGE);
  await at("flashcard-stock").waitFor();
  if (available) {
    await at("flashcard-start").click();
    await at("flashcard").waitFor();
    ok(!(await at("flashcard").locator("[lang=ja]").count()), "Dengar ke arti: tulisannya tidak tampil");
    await look("dengar");
    await at("flashcard-back").waitFor({ timeout: 15000 });
    ok(asked.length === 1 && asked[0].lang === "ja", `kata dibacakan suara server (${asked[0].text}), lalu kartunya terbalik`);
    await at("flashcard-hear").click();
    await p.waitForFunction(() => !document.querySelector("[data-testid=flashcard-hear]").disabled, null, { timeout: 15000 });
    ok(!(await p.locator(".vf-voice").count()), "tombol Dengar memutar lagi");
    await at("flashcard-quit").click();
  } else console.log("  TTS_URL tidak terpasang, suara tidak diperiksa");
  await p.route("**/study/tts/status", (r) => r.fulfill({ json: { available: false } }));
  await p.reload();
  await at("flashcard-seconds-0").click();
  await at("flashcard-start").click();
  await at("flashcard-no-voice").waitFor();
  ok(/tidak tersedia/.test(await at("flashcard-no-voice").innerText()), "suara mati ditulis jujur dan bacaannya tampil");
  await look("tanpa-suara");
  await ctx.close();
}

/** Tampilan di lebar dan bahasa lain, dengan 50 kartu supaya titik kemajuannya paling padat. */
async function sizes(user, width, lang, meaning, { height, level = 3 } = {}) {
  const { ctx, p, at, look } = await open(user, width, { lang, height, saved: { "manabi.meaning.lang": meaning, "manabi.vocabulary.level": String(level) } });
  await p.route("**/study/grade", (r) => r.abort()); // hanya melihat
  await p.goto(B + PAGE);
  await at("flashcard-stock").waitFor();
  await at("flashcard-pack-all").click();
  await at("flashcard-source-all").click();
  await at("flashcard-amount-50").click();
  await at("flashcard-seconds-0").click();
  await look("awal");
  await at("flashcard-start").click();
  await at("flashcard").waitFor();
  await look("tebak");
  await at("flashcard-turn").click();
  await p.waitForFunction(() => !document.querySelector("[data-testid=meaning-lang-wait]"));
  const inside = await at("flashcard-got").boundingBox();
  if (width === 390) ok(inside.y + inside.height <= height, `tombol Ingat terlihat tanpa menggulung (${width} x ${height})`);
  await look("jawaban");
  await at("flashcard-got").click();
  for (let i = 0; i < 25; i++) {
    const front = await p.evaluate(messy, ".kf");
    await at("flashcard-turn").click();
    const bad = [...front, ...(await p.evaluate(messy, ".kf"))];
    if (bad.length) throw new Error(`${width} ${lang} kartu ${await p.locator(".vf-word").innerText()}: ${bad.join(" | ")}`);
    await at("flashcard-got").click();
  }
  await at("tool-fullscreen").click();
  await look("penuh");
  await at("tool-fullscreen").click();
  await at("flashcard-quit").click();
  await at("flashcard-amount-10").click();
  await at("flashcard-start").click();
  for (let i = 0; i < 12; i++) { await at("flashcard-turn").click(); await at(i === 3 || i === 7 ? "flashcard-forgot" : "flashcard-got").click(); }
  await at("flashcard-result").waitFor();
  await look("hasil");
  await ctx.close();
}

try {
  const viewer = await student("lebar");
  const parts = {
    flow, material, language, sound,
    sizes: () => Promise.all([
      sizes(viewer, 1440, "en", "en"), sizes(viewer, 1024, "ja", "ja", { level: 1 }), sizes(viewer, 390, "id", "id", { height: 780, level: 5 }),
      sizes(viewer, 360, "en", "km", { height: 640 }), sizes(viewer, 360, "ja", "my", { height: 640, level: 2 }),
    ]),
  };
  const names = process.env.ONLY?.split(",") ?? Object.keys(parts);
  const run = await Promise.allSettled(names.map((n) => parts[n]()));
  const bad = run.filter((x) => x.status === "rejected").map((x) => x.reason);
  bad.forEach((e) => console.error("✗", e.message));
  ok(!bad.length && !errors.length, `semua lulus tanpa error halaman ${errors.join(" | ")}`);
} finally {
  await browser.close();
}
