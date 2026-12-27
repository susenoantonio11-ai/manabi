// E2E bekal huruf dan latihan di kelas Introduce to Japanese (docs/117, docs/163): nama menjadi katakana, jalan delapan toko, huruf kembar,
// dan hitungan tanggal di tab Materi, papan Huruf Interaktif, pelajaran Katakana, tab Latihan, catatan huruf di perangkat, dan alamat lama.
// Halaman penjelasannya diuji introduce-program.mjs. Suara benar-benar diputar di potongan yang diminta, bukan hanya tombolnya yang diperiksa.
// Hanya mengubah penyimpanan browser uji, tidak menulis ke server. OUT=folder menyimpan tangkapan layar.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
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

// Bekal huruf ada di tab Materi. Belum ada catatan belajar
const extras = async () => {
  await page.goto(`${HUB}/class?lesson=bh1&tab=class`);
  await page.click($("virtual-tab-materials"));
  await page.click($("class-tab-material"));
  await page.waitForSelector($("intro-extras"));
};
const extra = (id) => page.click($(`intro-extra-${id}`));
await extras();
ok((await page.locator(`${$("intro-extras")} .avr-chalk`).count()) === 0, "tanpa papan hijau kedua");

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
await extra("street");
const open = () => page.locator(`${$("intro-street")} [data-open=true]`).count();
await page.click($("intro-street-1"));
ok((await open()) === 0, "setelah pertemuan 1 belum ada toko yang terbuka");
await page.click($("intro-street-19"));
ok((await open()) === 8, "setelah pertemuan 19 semua toko terbuka");
await page.click($("intro-street-7"));
await hear("intro-shop-0", "w:すし", "papan nama toko");
await page.click($("intro-shop-6"));
ok((await text("intro-shop-detail")).includes("ぷ") && (await page.getAttribute($("intro-shop-start"), "href")).includes("lesson=h11"), "toko tertutup menunjukkan huruf yang kurang dan pertemuannya");

// Huruf kembar dan tujuan
await extra("twins");
ok((await page.getAttribute($("intro-twins"), "data-own")) === "false" && (await text("intro-review-note")).includes("Contoh siswa"), "tanpa catatan: ditandai contoh siswa");
ok((await page.getAttribute(`${$("intro-twins")} ${$("source-link")}`, "href")) === "/sources#kanjivg", "sumber goresan huruf cukup satu tautan");
ok((await text("intro-legend")).replace(/\s+/g, " ").includes("34 hafal 4 diulang 8 belum"), "keterangan tabel sama dengan isinya");
await hear("intro-pair-play-1", "ki", "huruf kembar");
await page.click($("intro-table-katakana"));
await hear("intro-cell-n", "n", "tabel katakana");
await extra("goal");
await page.click($("intro-pace-10"));
await page.click($("intro-target-0"));
ok((await page.getAttribute($("intro-date"), "data-days")) === "5", "46 huruf dengan 10 huruf sehari = 5 hari");
await noOverflow("komputer");

// Papan Huruf Interaktif, lalu Katakana
await page.goto(HUB);
await page.waitForLoadState("networkidle");
await page.locator($("intro-enter")).first().click(); // langsung ke ruangnya (docs/163)
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("intro-live-board"));
await shot("papan-tulis");
ok((await page.getAttribute($("source-link"), "href")) === "/sources#kanjivg", "papan tulis: satu tautan sumber goresan");
await page.click($("intro-step-words"));
await page.locator($("intro-word")).first().click(); // suaranya dari paket buku bila sudah diunggah
await page.waitForSelector(`${$("intro-word")}[data-playing=true]`);
ok(true, "kata di papan terdengar");
await page.click($("intro-board-done"));
for (const s of ["talk", "beats", "greet"]) {
  if (s === "talk" && !(await page.locator($("intro-step-talk")).count())) continue; // percakapan dari paket buku
  await page.click($("intro-board-next")); await page.waitForSelector(`${$("intro-live-board")}[data-step=${s}]`); }
await page.click($("intro-board-next-lesson"));
await page.waitForURL(/lesson=hari-1/);
ok(true, "papan lanjut ke Hari 1, sesudah hurufnya dipelajari");
await page.goto(`${HUB}/class?lesson=k1&tab=class`);
await page.click("[data-testid=virtual-tab-materials]");
await page.waitForSelector($("kana-a"));
ok((await page.locator("[data-testid=class-shell] h2", { hasText: "Class:" }).innerText()).includes("Katakana") && (await page.innerText($("kana-a"))).includes("ア"), "alamat pertemuan Katakana 1 yang lama tetap membuka pertemuan 1");
await page.waitForSelector($("vk-stroke-order"));

// Tab Latihan mencatat huruf yang salah
await page.goto(`${HUB}/class?lesson=h2&tab=practice`);
await page.click($("practice-start"));
const saved = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith("manabi.intro.progress")).map(([, v]) => JSON.parse(v))[0]);
// Pilihan pertama terus dipilih sampai satu huruf tercatat salah
do {
  if (await page.locator($("practice-why")).count()) await page.click($("practice-next"));
  await page.locator($("practice-option")).first().click();
  await page.waitForSelector($("practice-why"));
} while (!Object.values((await saved()).letters).some((x) => !x.right));
ok(true, "jawaban tercatat per huruf");
await page.click($("practice-end"));
await page.click($("practice-fresh"));
await page.click($("intro-drill-cards"));
await page.click($("practice-more"));
await page.click($("intro-cards-missed"));
await page.waitForURL(/cards=missed/);
ok(await page.locator($("intro-card")).isVisible(), "flashcard huruf yang masih salah");

// Bekal huruf dan ruangnya sekarang memakai catatan siswa
await extras();
await extra("twins");
await page.waitForSelector(`${$("intro-twins")}[data-own=true]`);
ok((await text("intro-review-note")).includes("perangkat ini"), "catatan disebut tersimpan di perangkat");

// Alamat lama
await page.goto(`${HUB}?lesson=h3`);
ok(page.url().includes("/class?lesson=h3"), "tautan pertemuan lama diteruskan ke kelas");
await page.goto(`${HUB}/class`);
await page.waitForURL(/view=class/);
await page.waitForSelector($("virtual-classroom"));
ok((await page.locator($("class-dashboard")).count()) === 0, "kelas langsung membuka ruangnya");

// Ponsel dan bahasa lain
for (const [lang, width] of [["id", 390], ["id", 360], ["en", 390], ["ja", 390], ["en", 1440], ["ja", 1440]]) {
  await page.setViewportSize({ width, height: 844 });
  await page.evaluate((l) => localStorage.setItem("manabi.locale", l), lang);
  await extras();
  for (const a of ["street", "twins", "goal", "name"]) {
    await extra(a);
    await page.waitForSelector($(`intro-${a}`));
    const m = await page.evaluate(messy, $("intro-extras"));
    if (m.length) throw new Error(`${lang} ${width} ${a}: ${m.join(" | ")}`);
    if (OUT && lang === "id") await page.screenshot({ path: `${OUT}/bekal-${a}-${width}.png`, fullPage: true });
  }
  await noOverflow(`${lang} ${width}`);
  const red = await page.evaluate(() => [...document.querySelectorAll(".jh *")].filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 140 && g < 90 && b < 90 && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()); }).length);
  ok(red === 0, `${lang} ${width}: tidak ada teks merah`);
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
