// E2E Artikel & Bacaan (docs/176): rak koran, ruang baca, arti kalimat, suara server, tulisan tegak, Cari isinya, kata penting, Catatan, Kamus, chat,
// Smartboard, riwayat, dan tata letak sampai 360 px. Mendaftarkan akun baru, jadi jalankan di lingkungan lokal dengan AI_PROVIDER=mock.
// Suara server diganti nada pendek di browser. OUT=folder menyimpan tangkapan layar, ONLY=flow|off|wide|phone|langs menjalankan satu bagian.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = "/practice/reading/library";
const { OUT, ONLY } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const errors = [];
const stamp = `${Date.now()}-${process.pid}`;
const student = async (name) => {
  const ctx = await browser.newContext();
  for (const [path, data] of [["auth/register", { email: `berita-${name}-${stamp}@example.com`, password: "Password123", display_name: "Uji Berita" }], ["programs/enroll", { program: "jlpt", full_name: "Uji Berita", target_level: "N3", password: "Password123" }]]) {
    const r = await ctx.request.post(`${B}/api/v1/${path}`, { data });
    if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`);
  }
  return ctx.storageState();
};
/** WAV hening setengah detik. */
const wav = (() => { const n = 4000, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; })();
const open = async (state, width, { lang = "id", voice = true } = {}) => {
  const ctx = await browser.newContext({ storageState: state, viewport: { width, height: width < 800 ? 780 : 900 }, hasTouch: width < 800, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(String(e)));
  if (voice) {
    await p.route("**/study/tts/status", (r) => r.fulfill({ json: { available: true, languages: ["ja", "id", "en"], voices: [] } }));
    await p.route("**/study/tts", (r) => r.fulfill({ body: wav, contentType: "audio/wav" }));
  }
  const look = async (name, root = ".nr", full = false) => {
    await p.waitForTimeout(300);
    const bad = await p.evaluate(messy, root);
    const side = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (OUT) await p.screenshot({ path: `${OUT}/${name}-${width}-${lang}.png`, fullPage: full });
    ok(!bad.length && side <= 0, `${name} ${width} px ${lang} rapi ${side > 0 ? `geser ${side} ` : ""}${bad.join(" | ")}`);
  };
  return { ctx, p, look, at: (id) => p.getByTestId(id) };
};

async function flow() {
  const state = await student("alur");
  const { ctx, p, at } = await open(state, 1440);
  await p.goto(B);
  await at("lp-explore").first().click();
  await at("lp-menu-articles").click();
  await at("news-rack").waitFor();
  ok(new URL(p.url()).pathname === PAGE && (await at("class-back").count()) === 1 && (await p.locator(".nr-source a").count()) === 1, "menu Jelajahi membuka rak, satu tombol Kembali");
  ok((await at("news-item").count()) === 5 && !(await at("class-add-material").count()), "lima berita, Tambah Materi tidak tampil untuk siswa");
  await at("news-words-empty").waitFor();
  ok((await at("news-history-empty").count()) === 1 && (await at("news-words-empty").count()) === 1, "riwayat dan kata simpanan kosong ditulis jujur");
  await at("news-minutes-3").click();
  ok((await at("news-item").count()) === 1, "saring 3 menit");
  await at("news-minutes-0").click();
  await at("dokkai-search").fill("kuda");
  ok((await at("news-item").count()) === 1, "mencari dengan judul terjemahan");
  await at("dokkai-search").fill("zzz");
  ok((await at("reading-empty").count()) === 1, "tidak ada yang cocok ditulis");
  await at("dokkai-search").fill("");
  await at("news-item").nth(1).click();
  await at("news-room").waitFor();
  const text = at("dokkai-news-text");
  const s = (i) => text.locator(`[data-s="${i}"]`);
  ok((await text.locator("rt").count()) > 100, "furigana tampil");
  await at("news-furigana").click();
  ok(!(await text.locator("rt").count()), "furigana dimatikan");

  await s(1).click();
  await p.waitForFunction(() => !/Menyiapkan/.test(document.querySelector('[data-testid="news-meaning"]')?.textContent ?? "Menyiapkan"));
  ok((await at("news-meaning").count()) === 1, "arti satu kalimat");
  await at("news-keep").click();
  ok(await at("news-keep").isDisabled(), "kalimat masuk Catatan");
  await at("news-notes").click();
  ok((await at("news-note").inputValue()).includes((await s(1).innerText()).slice(0, 12)), "Catatan memuat kalimatnya");
  await at("news-panel-close").click();
  await at("news-ask").click();
  ok(/Jelaskan kalimat ini/.test(await at("class-chat-panel").innerText()), "Tanya Sensei menawarkan kalimatnya");
  await at("class-chat-panel").getByRole("button", { name: /Tutup/ }).first().click();
  await at("news-meanings").click();
  ok((await at("news-meaning").count()) === (await text.locator("[data-s]").count()), "arti semua kalimat");
  await at("news-meanings").click();
  await s(1).click();

  const sent = [];
  p.on("request", (r) => r.url().endsWith("/study/tts") && sent.push(r.postDataJSON().lang));
  await at("news-play").click();
  await p.waitForFunction(() => document.querySelector('[data-s="1"].is-spoken'));
  await p.waitForFunction(() => document.querySelector('[data-s="2"].is-spoken'));
  await at("news-play").click();
  ok(!(await text.locator(".is-spoken").count()) && sent.length > 1 && sent.every((x) => x === "ja"), "suara server, kalimatnya ditandai berurutan, bisa dijeda");

  await at("news-question-0").click();
  await s(5).click();
  ok(/Belum/.test(await at("news-message").first().innerText()), "kalimat yang salah diberi tahu");
  await at("news-show").last().click();
  ok((await text.locator(".is-answer").count()) === 1, "Tunjukkan kalimatnya");
  const data = await p.evaluate(() => document.querySelector(".is-answer").dataset.s);
  await at("news-question-1").click();
  await s(1).click();
  ok(/Benar/.test(await p.locator(".nr-side").getByTestId("news-message").innerText()), `kalimat yang benar diterima (${data})`);

  await at("news-word-0").click();
  ok((await text.locator(".nr-word.is-shown").count()) > 0, "letak kata ditandai");
  await at("news-save-3").click();
  await p.waitForFunction(() => document.querySelector('[data-testid="news-save-3"]').getAttribute("aria-pressed") === "true");
  await at("news-save-2").click();
  await p.waitForFunction(() => document.querySelector('[data-testid="news-save-2"]').getAttribute("aria-pressed") === "true");
  await at("news-save-2").click();
  await p.waitForFunction(() => document.querySelector('[data-testid="news-save-2"]').getAttribute("aria-pressed") === "false");
  ok(true, "kata disimpan dan dihapus dari Favorit");

  await at("news-dictionary").click();
  await at("class-dictionary").waitFor();
  await at("news-panel-close").click();
  await at("news-vertical").click();
  ok((await text.evaluate((e) => getComputedStyle(e).writingMode)) === "vertical-rl", "tulisan tegak");
  await at("news-vertical").click();
  ok((await at("source-link").count()) > 0 && (await at("voice-sources").count()) === 1, "tautan sumber berita dan suara");

  await at("news-smartboard").click();
  await at("class-shell").waitFor();
  ok(/tab=board/.test(p.url()), "berita dibuka di Smartboard");
  await at("class-back").click();
  await at("news-room").waitFor();
  ok(!/tab=/.test(p.url()), "Kembali dari Smartboard pulang ke ruang baca");
  await p.waitForTimeout(5500);
  await at("class-back").click();
  await at("news-history").waitFor();
  ok((await at("news-history").locator("li").count()) === 1 && (await p.locator(".nr-ribbon").count()) === 1, "riwayat dan pita penanda");
  await at("news-words").locator("li").first().waitFor();
  ok((await at("news-words").locator("li").count()) === 1, "kata simpanan tampil di rak");
  await at("class-back").click();
  await p.waitForURL(`${B}/`);
  ok(true, "Kembali dari rak ke halaman sebelumnya");
  await ctx.close();
}

async function off() {
  const { ctx, p, at } = await open(await student("mati"), 1024, { voice: false });
  await p.route("**/study/tts/status", (r) => r.fulfill({ json: { available: false } }));
  await p.route("**/study/reader", (r) => r.fulfill({ status: 503, json: { error: { code: "ai_disabled", message: "AI mati" } } }));
  await p.goto(`${B}${PAGE}?article=200219`);
  await at("news-play").click();
  await at("news-voice-off").waitFor();
  await p.locator('[data-s="0"]').click();
  await p.waitForFunction(() => /belum bisa/.test(document.querySelector('[data-testid="news-meaning"]')?.textContent ?? ""));
  ok(true, "suara dan AI mati ditulis jujur");
  await ctx.close();
}

async function layout(widths) {
  const state = await student(`layar${widths[0]}`);
  for (const w of widths) {
    const { ctx, p, look, at } = await open(state, w);
    await p.goto(`${B}${PAGE}`);
    await at("news-history-empty").waitFor();
    await look("rak", ".nr", true);
    const cut = await p.evaluate(() => [...document.querySelectorAll(".nr-lines, .nr-sub")].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.getBoundingClientRect().height > e.parentElement.getBoundingClientRect().height + 1).map((e) => e.textContent));
    ok(!cut.length, `judul koran muat ${w} px ${cut}`);
    await p.goto(`${B}${PAGE}?article=200339`);
    await at("news-room").waitFor();
    await look("baca", ".nr", w > 800);
    await p.locator('[data-s="1"]').click();
    await p.waitForFunction(() => !/Menyiapkan/.test(document.querySelector('[data-testid="news-meaning"]')?.textContent ?? "Menyiapkan"));
    await look("arti");
    if (w <= 1180) { await at("news-more").click(); await look("alat"); }
    await at("news-vertical").last().click();
    await look("tegak");
    if (w <= 760) {
      await at("news-tab-find").click();
      await look("cari");
      await at("news-question-2").click();
      await look("dicari");
      await at("news-tab-words").click();
      await look("kata");
    }
    if (w <= 1180) await at("news-more").click();
    await (await at("news-notes").last()).click();
    await look("catatan");
    await at("news-panel-close").click();
    await at("class-tool-chat").click();
    await look("chat");
    await ctx.close();
  }
}

async function langs() {
  const state = await student("bahasa");
  for (const lang of ["en", "ja"]) for (const w of [1440, 360]) {
    const { ctx, p, look, at } = await open(state, w, { lang });
    await p.goto(`${B}${PAGE}`);
    await at("news-history-empty").waitFor();
    await look("rak");
    await p.goto(`${B}${PAGE}?article=200131`);
    await at("news-room").waitFor();
    await look("baca");
    if (w === 360) { await at("news-tab-find").click(); await look("cari"); }
    await ctx.close();
  }
}

const parts = { flow, off, wide: () => layout([1440, 1280, 1024]), phone: () => layout([768, 390, 360]), langs };
const done = await Promise.allSettled(Object.entries(parts).filter(([k]) => !ONLY || ONLY.split(",").includes(k)).map(([k, f]) => f().catch((e) => { throw new Error(`${k}: ${e.message}`); })));
await browser.close();
const bad = [...done.flatMap((d) => (d.status === "rejected" ? [d.reason.message] : [])), ...errors];
if (bad.length) { console.error("✗ GAGAL\n" + bad.join("\n")); process.exit(1); }
console.log("LULUS");
