// E2E bahasa arti (docs/169): siswa memilih bahasa arti di kelas Kanji, kelas Vocabulary, dan Kanji Flashcard. Pilihannya diingat, kuis dan
// permainan selalu satu bahasa, AI mati ditulis jujur, dan tamu tidak pernah meminta AI. Tata letak sampai 360 px.
// Mengubah data: jalankan di lingkungan lokal dengan AI_PROVIDER=mock dan seed. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { OUT } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const MOCK = "[MOCK]"; // awalan terjemahan AI tiruan

const browser = await chromium.launch();
const errors = [];
const stamp = `${Date.now()}-${process.pid}`;
const account = await browser.newContext();
const post = async (path, data) => {
  const r = await account.request.post(`${B}/api/v1/${path}`, { data });
  if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`);
  return r.json();
};
await post("auth/register", { email: `arti-${stamp}@example.com`, password: "Password123", display_name: "Uji Arti" });
await post("programs/enroll", { program: "jlpt", full_name: "Uji Arti", target_level: "N5", password: "Password123" });
const storageState = await account.storageState();

const open = async (width, { locale = "en", lang = null, guest = false } = {}) => {
  const ctx = await browser.newContext({ storageState: guest ? undefined : storageState, viewport: { width, height: width < 800 ? 780 : 900 }, hasTouch: width < 800, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript(([l, m]) => { localStorage.setItem("manabi.locale", l); if (m && !localStorage.getItem("manabi.meaning.lang")) localStorage.setItem("manabi.meaning.lang", m); }, [locale, lang]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(String(e)));
  const made = [];
  p.on("request", (r) => r.url().endsWith("/study/meanings/make") && made.push(r.postDataJSON()));
  const settled = () => p.waitForFunction(() => !document.querySelector("[data-testid=meaning-lang-wait]"));
  const look = async (name, root) => {
    await p.waitForTimeout(300);
    const bad = await p.evaluate(messy, root);
    if (OUT) await p.screenshot({ path: `${OUT}/${name}-${width}-${locale}.png` });
    ok(!bad.length, `${name} ${width} px ${locale} rapi ${bad.join(" | ")}`);
  };
  return { ctx, p, made, settled, look, at: (id) => p.getByTestId(id) };
};
const KANJI = `/kanji/learn?view=class&tab=board&char=${encodeURIComponent("日")}`;
const board = async ({ p, at }, url, live) => {
  await p.goto(B + url);
  await at("virtual-classroom").waitFor();
  await at("virtual-tab-board").click();
  while ((await at("class-board").getAttribute("data-step")) !== "form") await at("board-next").click();
  await at(live).waitFor();
};

async function kanji() {
  const s = await open(1440);
  const { p, at, made, settled } = s;
  await board(s, KANJI, "kanji-live-board");
  const text = () => p.locator(".kjb-meaning").innerText();
  ok((await at("meaning-lang").inputValue()) === "en" && !(await text()).includes(MOCK) && !made.length, "awalnya mengikuti bahasa situs, tanpa AI");
  await at("meaning-lang").selectOption("vi");
  await p.waitForFunction((m) => document.querySelector(".kjb-meaning")?.textContent.includes(m), MOCK);
  ok(/AI/.test(await text()) && (await p.locator(".kjb-meaning [lang=vi][translate=no]").count()) === 1, `arti berganti ke bahasa pilihan dan bertanda AI (${(await text()).replace(/\s+/g, " ")})`);
  await settled();
  ok(made.every((x) => x.lang === "vi" && x.kanji.length + x.words.length + x.sentences.length <= 40), `diminta sekaligus, ${made.length} kali`);
  await at("kanji-step-words").click();
  await at("kanji-board-word").first().click();
  ok((await at("kanji-board-word").first().innerText()).includes(MOCK), "arti contoh kata ikut");
  await at("kanji-step-match").click();
  const cells = await at("kanji-match-r").allInnerTexts();
  ok(cells.length === 5 && cells.every((x) => x.includes(MOCK)), "permainan mencocokkan satu bahasa");
  await p.reload();
  await at("virtual-classroom").waitFor();
  const before = made.length;
  await board(s, KANJI, "kanji-live-board");
  await p.waitForFunction((m) => document.querySelector(".kjb-meaning")?.textContent.includes(m), MOCK);
  await settled();
  ok((await at("meaning-lang").inputValue()) === "vi" && made.length === before, "pilihan diingat, dan arti yang sudah ada tidak meminta AI lagi");

  // Kuis arti: semua pilihannya satu bahasa
  const quiz = p.waitForResponse((r) => r.url().includes("/kanji-library/quiz") && r.url().includes("mode=meaning"));
  await at("virtual-tab-practice").click();
  await at("kanji-drill").waitFor();
  const got = await (await quiz).json();
  ok(got.lang === "vi" && got.questions.length === 10 && got.questions.every((q) => q.options.every((o) => o.startsWith(MOCK))), "kuis arti memakai bahasa pilihan di semua pilihan jawabannya");
  await s.ctx.close();
}

async function vocabulary() {
  const s = await open(1440, { lang: "ko" });
  const { p, at, settled } = s;
  await board(s, "/vocabulary/learn?view=class&tab=board", "vocabulary-live-board");
  await p.waitForFunction((m) => document.querySelector(".kjb-meaning")?.textContent.includes(m), MOCK);
  await settled();
  ok(true, "arti kosakata dalam bahasa pilihan");
  await at("vocabulary-step-sentences").click();
  const line = at("vocabulary-board-sentence").first();
  if (await line.count()) {
    await line.click();
    ok((await line.innerText()).includes(MOCK), "terjemahan contoh kalimat ikut");
  }
  await at("vocabulary-step-match").click();
  ok((await at("vocabulary-match-r").allInnerTexts()).every((x) => x.includes(MOCK)), "permainan kosakata satu bahasa");
  await s.ctx.close();
}

async function flashcard() {
  const s = await open(1440, { locale: "id" });
  const { p, at } = s;
  await p.goto(`${B}/kanji/flashcard`);
  await at("flashcard-stock").waitFor();
  ok((await at("meaning-lang").inputValue()) === "id", "situs bahasa Indonesia: artinya langsung bahasa Indonesia");
  await at("meaning-lang").selectOption("th");
  await at("flashcard-seconds-0").click();
  await at("flashcard-start").click();
  await at("flashcard-turn").click();
  await p.waitForFunction((m) => document.querySelector(".kf-mean")?.textContent.includes(m), MOCK);
  ok(true, "kartu memakai bahasa pilihan");
  await s.ctx.close();
}

/** Vocabulary Flashcard dari menu Jelajahi: kartu materi yang dibuka, dan kartu "Dari materi" (Paket Materi). */
async function vocabCards() {
  const s = await open(1440, { lang: "es" });
  const { p, at, settled } = s;
  const saved = await s.ctx.request.post(`${B}/api/v1/collect/quick`, { data: { text: "音楽", context: { selected_text: "音楽", sentence: "音楽を聞く。" } } });
  ok(saved.ok(), "kata disimpan ke Paket Materi");
  await p.goto(`${B}/vocabulary/learn?tab=practice&drill=flashcard`);
  await at("vocabulary-practice").waitFor();
  await p.locator(".mpr-go").click();
  const card = at("practice-card");
  await card.click();
  const shows = (id) => p.waitForFunction(([i, m]) => document.querySelector(`[data-testid=${i}]`)?.textContent.includes(m), [id, MOCK]);
  await shows("practice-card");
  ok((await card.locator("[lang=es]").count()) > 0, "kartu yang sudah dimulai ikut bahasa pilihan");
  if (OUT) await p.screenshot({ path: `${OUT}/kartu-kosakata.png` });
  await at("meaning-lang").selectOption("zh");
  await card.locator("[lang=zh]").first().waitFor();
  await settled();
  ok(true, "bahasa diganti di tengah latihan: kartunya langsung ikut");

  await p.goto(`${B}/vocabulary/learn?tab=practice&drill=flashcard&source=review`);
  await at("vocabulary-cards-material").click();
  await at("vocabulary-packs").waitFor();
  await at("vocabulary-flashcard").click();
  await shows("vocabulary-flashcard");
  ok((await at("vocabulary-flashcard").locator("[lang=zh]").count()) > 0, "kartu Dari materi ikut bahasa pilihan");
  await at("vocabulary-cards-random").click();
  await at("vocabulary-packs").waitFor({ state: "detached" });
  await at("vocabulary-flashcard").click();
  await shows("vocabulary-flashcard");
  ok(true, "kartu lainnya ikut juga");
  await s.ctx.close();
}

/** AI mati: arti Inggris tetap tampil dan keterangannya jujur. */
async function off() {
  const s = await open(1440, { lang: "ne" });
  await s.p.route("**/study/meanings/make", (r) => r.fulfill({ status: 503, json: { error: { code: "ai_not_configured", message: "AI mati" } } }));
  await board(s, KANJI, "kanji-live-board");
  await s.at("meaning-lang-partial").waitFor();
  ok(/day/.test(await s.p.locator(".kjb-meaning").innerText()), "AI mati: arti Inggris tetap tampil dengan keterangan");
  await s.p.waitForTimeout(1500);
  ok(s.made.length === 1, "AI yang mati tidak ditanya terus-menerus");
  await s.at("kanji-step-match").click();
  ok(!(await s.at("kanji-match-r").allInnerTexts()).some((x) => x.includes(MOCK)), "permainannya tidak tercampur");
  await s.ctx.close();
}

async function guest() {
  const s = await open(1440, { lang: "vi", guest: true });
  const bad = [];
  s.p.on("response", (r) => [401, 403].includes(r.status()) && r.url().includes("meanings") && bad.push(r.url()));
  await s.p.goto(`${B}/kanji/learn?view=class&tab=board`);
  await board(s, new URL(s.p.url()).pathname + new URL(s.p.url()).search, "kanji-live-board");
  await s.settled();
  ok((await s.at("meaning-lang").count()) === 1 && !s.made.length && !bad.length, "tamu bisa memilih bahasa tanpa pernah meminta AI");
  await s.ctx.close();
}

async function sizes(width, locale, lang) {
  const s = await open(width, { locale, lang });
  await board(s, KANJI, "kanji-live-board");
  await s.settled();
  await s.look("papan-kanji", ".kjb-board");
  await board(s, "/vocabulary/learn?view=class&tab=board", "vocabulary-live-board");
  await s.settled();
  await s.look("papan-kosakata", ".kjb-board");
  await s.at("virtual-tab-practice").click();
  await s.at("vocabulary-practice").waitFor();
  await s.look("latihan", ".mean-lang");
  await s.at("virtual-tab-materials").click();
  await s.at("class-tab-material").click();
  await s.at("vocabulary-finder").waitFor();
  await s.at("vocabulary-finder").scrollIntoViewIfNeeded();
  await s.look("materi", "[data-testid=vocabulary-finder]");
  await s.p.goto(`${B}/kanji/flashcard`);
  await s.at("flashcard-stock").waitFor();
  await s.at("meaning-lang").scrollIntoViewIfNeeded();
  await s.look("flashcard", ".kf");
  await s.ctx.close();
}

const ONLY = process.env.ONLY;
const parts = { kanji, vocabulary, vocabCards, flashcard, off, guest, sizes: () => Promise.all([sizes(1440, "id", "km"), sizes(390, "en", "my"), sizes(360, "ja", "ja")]) };
for (const [name, run] of Object.entries(parts)) if (!ONLY || ONLY === name) await run();
ok(!errors.length, `tanpa kesalahan halaman ${errors[0] ?? ""}`);
await browser.close();
