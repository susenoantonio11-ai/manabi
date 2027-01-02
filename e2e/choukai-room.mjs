// E2E ruang Daily Conversation Class (docs/116, docs/160): papan Percakapan Interaktif (dengar tiga kali dan langkah lain) dengan suara
// yang benar-benar berjalan, sumber suara di /sources, dan tautan Choukai Practice lama. Pintu masuknya diuji di class-entry.mjs.
// Mengubah data: jalankan di lingkungan lokal, bukan produksi. Butuh akun admin dan seed baru. OUT=folder menyimpan tangkapan layar.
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

// Sumber suara di Sumber & Lisensi
await page.goto(`${B}/sources#suara`);
const voices = await page.innerText($("sources-voices"));
for (const x of ["VOICEVOX", "玄野武宏", "冥鳴ひまり", "Supertonic", "LGPL"]) ok(voices.includes(x), `sumber suara menyebut ${x}`);
ok(!/HeyGen|ElevenLabs/i.test(await page.innerText("main")), "layanan berbayar tidak didaftarkan");

// Papan: dengar tiga kali
await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("manabi.choukai.listen")).forEach((k) => localStorage.removeItem(k)));
await page.goto(`${B}/practice/choukai/learning/class?tab=board`);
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
// Percakapan yang punya kelas bicara berakhir di langkah 話す (docs/249), yang lain menawarkan percakapan berikutnya
if ((await page.getAttribute($("choukai-live-board"), "data-step")) === "speak") ok(await page.locator($("choukai-speak")).isVisible(), "langkah terakhir membuka latihan bicara 話す");
else ok(await page.locator($("choukai-board-next-talk")).isVisible(), "langkah terakhir menawarkan percakapan berikutnya");

// Alamat Choukai Practice lama
const mat = (await N3())[0].material_id ?? (await N3())[0].id;
await page.goto(`${B}/practice/choukai/practice?level=3&material=${mat}&q=2`);
await page.waitForURL((x) => x.pathname === `/practice/materials/${mat}`);
ok(true, "Choukai Practice lama membuka materinya");
// Isi tab Latihan diperiksa di e2e/material-practice.mjs (docs/128)

ok(sounds.length >= 1 && sounds.every((s) => [200, 206, 304].includes(s.status) && (s.status === 304 || s.type === "audio/mpeg")), `${sounds.length} permintaan suara berhasil sebagai audio/mpeg`);

// Tampilan rapi di komputer dan ponsel, tiga bahasa
const L = "/practice/choukai/learning/class";
const views = [[`${L}?talk=clinic&view=class&tab=class`, "choukai-talk-lesson", "kelas"], [`${L}?talk=clinic&room=board&step=form`, "choukai-live-board", "papan"], [`${L}?tab=practice&drill=quick`, "practice-setup-quick", "cepat"], [`${L}?tab=practice&drill=numbers`, "practice-setup-numbers", "angka"], ["/sources", "sources-voices", "sumber"]];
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
      if (OUT) await p.screenshot({ path: `${OUT}/${name}-${lang}-${w}.png`, fullPage: true });
    }
  }
  await c.close();
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
