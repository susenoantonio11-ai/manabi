// E2E halaman utama Introduce to Japanese (docs/117): panel masuk, nama menjadi katakana, jalan delapan toko, contoh belajar dan
// latihan, huruf kembar, hitungan tanggal, papan Huruf Interaktif, pelajaran Katakana, tab Latihan, catatan huruf di perangkat,
// dan alamat kelas lama. Suara benar-benar diputar di potongan yang diminta, bukan hanya tombolnya yang diperiksa.
// Hanya mengubah penyimpanan browser uji, tidak menulis ke server. OUT=folder menyimpan tangkapan layar.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const HUB = `${B}/course/introduce-to-japanese`;
const SOUND = JSON.parse(readFileSync(new URL("../frontend/src/components/intro/intro-sound.json", import.meta.url)));
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;

const browser = await chromium.launch({ args: ["--autoplay-policy=user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => {
  if (!localStorage.getItem("manabi.locale")) localStorage.setItem("manabi.locale", "id");
  // Mencatat potongan suara yang benar-benar terdengar (berjalan dan tidak dibisukan)
  window.__heard = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.__watched) {
      this.__watched = true;
      this.addEventListener("timeupdate", () => !this.muted && !this.paused && window.__heard.push(this.currentTime));
    }
    return play.call(this);
  };
});
const page = await ctx.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

const text = (id) => page.innerText($(id));
const shot = async (name) => OUT && page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
/** Tekan, lalu tunggu potongan suara itu benar-benar terdengar. */
const hear = async (act, clip, name) => {
  const [from, seconds] = SOUND[clip];
  await page.evaluate(() => { window.__heard = []; });
  await (typeof act === "string" ? page.click($(act)) : act());
  await page.waitForFunction(([a, b]) => window.__heard.some((t) => t >= a && t <= b), [from, from + seconds + 0.3]);
  ok(true, `${name} terdengar`);
};
const noOverflow = async (name) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: tidak bergeser ke samping`);

// Halaman utama, belum ada catatan belajar
await page.goto(HUB);
await page.waitForSelector($("intro-hub"));
ok((await page.locator(".jh .avr-chalk").count()) === 1, "hanya satu papan hijau");
ok((await page.locator($("lp-footer")).count()) === 1, "footer sama dengan beranda");
ok((await page.locator(".jh a[href='/sources#suara']").count()) === 1, "sumber suara hanya satu tautan");
ok((await text("intro-next-lesson")).includes("Coba dengar dulu"), "tanpa catatan: diajak mendengar dulu");
ok((await page.getAttribute($("intro-enter-room"), "href")).includes("lesson=h1"), "Masuk Smart Classroom membuka pertemuan 1");
await hear("intro-door-a", "a", "huruf di panel masuk");

// Nama
await page.fill($("intro-name-input"), "Siti");
ok((await text("intro-name-sentence")).includes("シティ"), "Siti ditulis シティ");
await hear("intro-name-play", "n0", "nama");
await page.fill($("intro-name-input"), "Lala");
ok((await text("intro-name-sentence")).includes("ララ") && (await text("intro-name-why")).includes("tidak membedakan l dan r"), "Lala ditulis ララ dengan penjelasannya");
await hear("intro-name-play", "ra", "nama yang dirangkai dari huruf");
await page.fill($("intro-name-input"), "123");
ok((await text("intro-name-why")).includes("huruf Latin") && (await page.isDisabled($("intro-name-play"))), "nama tanpa huruf: diminta mengetik huruf Latin");
await page.click($("intro-name-Rizki"));

// Jalan toko
const open = () => page.locator(`${$("intro-street")} [data-open=true]`).count();
await page.click($("intro-street-1"));
ok((await open()) === 0, "setelah pertemuan 1 belum ada toko yang terbuka");
await page.click($("intro-street-12"));
ok((await open()) === 8, "setelah pertemuan 12 semua toko terbuka");
await page.click($("intro-street-7"));
await hear("intro-shop-0", "w:すし", "papan nama toko");
await page.click($("intro-shop-6"));
ok((await text("intro-shop-detail")).includes("ぷ") && (await page.getAttribute($("intro-shop-start"), "href")).includes("lesson=h11"), "toko tertutup menunjukkan huruf yang kurang dan pertemuannya");

// Contoh kelas
await page.locator($("intro-paper")).scrollIntoViewIfNeeded();
const box = await page.locator($("intro-paper")).boundingBox();
for (let i = 0; i < 3; i++) {
  await page.mouse.move(box.x + 60 + i * 40, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 80 + i * 40, box.y + 200, { steps: 4 });
  await page.mouse.up();
}
ok((await text("intro-write-say")).includes("Pas, 3 goresan"), "goresan か dihitung");
await page.click($("intro-act-sound"));
await hear("intro-sound-ki", "ki", "bunyi huruf");
await page.click($("intro-act-words"));
await hear(() => page.locator($("intro-word")).nth(1).click(), "w:えき", "kata pertama");
await page.click($("intro-act-beats"));
await hear("intro-beat-play-1", "p0b", "おばあさん");
await page.click($("intro-act-greet"));
await hear("intro-greet-0", "s0", "salam");
await page.click($("intro-act-quiz"));
await page.locator($("quiz-option")).first().click();
ok((await text("quiz-say")).includes("dibaca"), "tebak huruf menjelaskan jawabannya");
ok((await page.getAttribute($("intro-real"), "href")).includes("drill=quiz"), "contoh latihan menuju latihan aslinya");
await page.click($("intro-act-arrange"));
const word = await page.getAttribute($("intro-arrange"), "data-answer");
for (const c of word) await page.locator(`${$("intro-tile")}:not(:disabled)`, { hasText: c }).first().click();
ok((await text("intro-arrange-say")).includes("Benar"), `kata ${word} tersusun`);
await page.click($("intro-act-cards"));
await page.click($("intro-card"));
await page.click($("intro-grade-2"));
ok((await text("intro-cards")).includes("Kartu 2"), "kartu berikutnya muncul setelah dinilai");

// Huruf kembar dan tujuan
ok((await page.getAttribute($("intro-twins"), "data-own")) === "false" && (await text("intro-review-note")).includes("Contoh siswa"), "tanpa catatan: ditandai contoh siswa");
ok((await page.getAttribute($("source-link"), "href")) === "/sources#kanjivg", "sumber goresan huruf cukup satu tautan");
ok((await text("intro-legend")).replace(/\s+/g, " ").includes("34 hafal 4 diulang 8 belum"), "keterangan tabel sama dengan isinya");
await hear("intro-pair-play-1", "ki", "huruf kembar");
await page.click($("intro-table-katakana"));
await hear("intro-cell-n", "n", "tabel katakana");
await page.click($("intro-pace-10"));
await page.click($("intro-target-0"));
ok((await page.getAttribute($("intro-date"), "data-days")) === "5", "46 huruf dengan 10 huruf sehari = 5 hari");
ok((await page.getAttribute($("intro-plan"), "href")).startsWith("/planner?"), "rencana belajar membuka Study Planner");
await noOverflow("komputer");
await page.evaluate(() => window.scrollTo(0, 0));
await shot("utama");

// Papan Huruf Interaktif, lalu Katakana
await page.click($("intro-enter-room"));
await page.click($("virtual-class-enter")); // halaman depan kelas dulu (docs/121)
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("intro-live-board"));
await shot("papan-tulis");
ok((await page.getAttribute($("source-link"), "href")) === "/sources#kanjivg", "papan tulis: satu tautan sumber goresan");
await page.click($("intro-step-words"));
await hear(() => page.locator($("intro-word")).first().click(), "w:あめ", "kata di papan");
await page.click($("intro-board-done"));
for (const s of ["beats", "greet"]) { await page.click($("intro-board-next")); await page.waitForSelector(`${$("intro-live-board")}[data-step=${s}]`); }
await page.click($("intro-board-next-lesson"));
await page.waitForURL(/lesson=h2/);
ok(true, "papan lanjut ke pertemuan 2");
await page.goto(`${HUB}/class?lesson=k1&tab=class`);
await page.click("[data-testid=virtual-tab-materials]");
await page.waitForSelector($("kana-ka"));
ok((await page.locator("[data-testid=class-shell] h2", { hasText: "Class:" }).innerText()).includes("Katakana") && (await page.innerText($("kana-ka"))).includes("カ"), "pertemuan Katakana 1 terbuka");
await page.waitForSelector($("vk-stroke-order"));

// Tab Latihan mencatat huruf yang salah
await page.goto(`${HUB}/class?lesson=h2&tab=practice`);
await page.waitForSelector($("quiz"));
const kana = await text("quiz-kana");
await page.locator($("quiz-option")).first().click();
const right = await page.locator(`${$("quiz-option")}.is-right`).innerText();
if (!(await page.locator(`${$("quiz-option")}.is-wrong`).count())) {
  await page.click($("quiz-next"));
}
// Jawab salah dengan sengaja sampai satu huruf tercatat
const saved = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith("manabi.intro.progress")).map(([, v]) => JSON.parse(v))[0]);
while (!Object.values((await saved()).letters).some((x) => !x.right)) {
  if (await page.locator($("quiz-next")).count()) await page.click($("quiz-next"));
  await page.locator($("quiz-option")).last().click();
}
ok(!!(await saved()).letters[kana] && !!right, "jawaban tercatat per huruf");
await page.click($("intro-drill-listen"));
await hear("intro-listen-play", { さ: "sa", し: "shi", す: "su", せ: "se", そ: "so" }[await page.getAttribute($("intro-listen"), "data-answer")] ?? "sa", "dengar dan pilih");
await page.click($("intro-drill-cards"));
await page.click($("intro-cards-missed"));
await page.waitForURL(/cards=missed/);
ok(await page.locator($("intro-card")).isVisible(), "flashcard huruf yang masih salah");

// Halaman utama sekarang memakai catatan siswa
await page.goto(HUB);
await page.waitForSelector(`${$("intro-twins")}[data-own=true]`);
ok((await text("intro-next-lesson")).includes("Hiragana pertemuan 2"), "pelajaran berikutnya dari catatan siswa");
ok((await text("intro-review-note")).includes("perangkat ini"), "catatan disebut tersimpan di perangkat");

// Alamat lama
await page.goto(`${HUB}?lesson=h3`);
ok(page.url().includes("/class?lesson=h3"), "tautan pertemuan lama diteruskan ke kelas");
await page.goto(`${HUB}/class`);
await page.waitForSelector($("class-dashboard"));
ok(true, "kelas tetap dibuka lewat dashboard");

// Ponsel dan bahasa lain
for (const [lang, width] of [["id", 390], ["en", 390], ["ja", 390], ["en", 1440], ["ja", 1440]]) {
  await page.setViewportSize({ width, height: 844 });
  await page.evaluate((l) => localStorage.setItem("manabi.locale", l), lang);
  await page.goto(HUB);
  await page.waitForSelector($("intro-hub"));
  for (const a of ["sound", "words", "beats", "greet", "quiz", "listen", "arrange", "cards", "write"]) {
    await page.click($(`intro-act-${a}`));
    await page.waitForSelector($(`intro-work-${a}`));
    if (OUT && width === 390 && lang === "id") await page.locator($(`intro-work-${a}`)).screenshot({ path: `${OUT}/hp-${a}.png` });
    if (!(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))) throw new Error(`${lang} ${width} ${a} bergeser ke samping`);
  }
  await noOverflow(`${lang} ${width}`);
  const red = await page.evaluate(() => [...document.querySelectorAll(".jh *")].filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 140 && g < 90 && b < 90 && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()); }).length);
  ok(red === 0, `${lang} ${width}: tidak ada teks merah`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(`${lang}-${width}`);
}
await page.evaluate(() => localStorage.setItem("manabi.locale", "id"));
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${HUB}/class?lesson=h12&room=board`);
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("intro-live-board"));
await noOverflow("papan di ponsel");
await shot("hp-papan");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
