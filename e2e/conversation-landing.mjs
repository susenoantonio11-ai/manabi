// E2E halaman utama Daily Conversation Class (docs/252): terbuka tanpa login, lima tempat bersuara dan bisa dijawab, kelas bicara yang benar-benar
// berjalan (rekaman, mulut, dua cabang jawaban, mikrofon tiruan), bentuk ucap, jawab cepat, satu suara sekaligus, tautan, tiga bahasa, 320 sampai 1440 px.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const PAGE = "/practice/choukai", ROOM = "/practice/choukai/learning/class";
const TITLES = { id: "Daily Conversation Class", en: "Daily Conversation Class", ja: "日常会話クラス" };
const one = (s) => s.replace(/\s+/g, " ").trim();
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const errors = [];
const open = async (width, locale = "id", path = PAGE, init) => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 } });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${B}${path}`);
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const waitAt = (p, v) => p.waitForFunction((x) => document.querySelector("[data-testid=dc-speak]").dataset.at === x, v, { timeout: 30000 });

const places = async () => {
  const p = await open(1440), at = (id) => p.getByTestId(id);
  ok(one(await p.locator("h1").innerText()) === TITLES.id, "halaman terbuka tanpa login");
  const scene = await at("dc-scene").boundingBox();
  ok(scene.width <= 640 && scene.height <= 366 && scene.y + scene.height < 900, `adegannya ramping dan utuh di layar pertama (${Math.round(scene.width)} x ${Math.round(scene.height)})`);
  ok((await at("dc-answer-0").count()) === 0, "jawaban baru muncul setelah didengarkan");
  const talk = async (id, answer) => {
    await at(`dc-place-${id}`).click();
    await at("dc-scene-play").click();
    await p.waitForFunction(() => document.querySelector("[data-testid=dc-scene]").dataset.talking !== undefined);
    ok((await p.locator("[data-testid=dc-scene] svg .m1").evaluateAll((x) => x.filter((e) => getComputedStyle(e).animationName !== "none").length)) === 1, `${id}: hanya mulut yang berbicara yang bergerak`);
    await at("dc-answer-0").waitFor({ timeout: 40000 });
    await at(`dc-answer-${answer}`).click();
    return one(await at("dc-caption").innerText());
  };
  const first = await talk("store", 0);
  ok(first.length > 20, `minimarket: jawaban dan alasannya terbuka (${first.slice(0, 60)})`);
  await talk("home", 1);
  for (const id of ["clinic", "office", "radio"]) {
    await at(`dc-place-${id}`).click();
    ok((await p.locator("[data-testid=dc-scene] svg [data-p]").count()) === (id === "radio" ? 1 : 2), `${id}: gambarnya lengkap`);
    if (SHOTS) await at("dc-scene").screenshot({ path: `${SHOTS}/tempat-${id}.png` });
  }
  await p.context().close();
};

/** Dua cabang jawaban lewat tombol, di dua jendela sekaligus. */
const speak = async (choice) => {
  const p = await open(choice ? 390 : 1440), at = (id) => p.getByTestId(id);
  await at("dc-start").click();
  await p.waitForFunction(() => document.querySelector("[data-testid=dc-speak]").dataset.sound === "true");
  ok((await p.locator("[data-testid=dc-speak] .sp-fig.is-talking, [data-testid=dc-speak] .sp-fig[data-talking=true]").count()) === 1, "satu tokoh berbicara dan mulutnya bergerak");
  await at("dc-pause").click();
  const line = await at("dc-say").innerText();
  await p.waitForTimeout(3500);
  ok((await at("dc-say").innerText()) === line && (await at("dc-speak").getAttribute("data-sound")) === "false", "Jeda menghentikan percakapannya");
  await at("dc-start").click();
  let turns = 0;
  while ((await at("dc-speak").getAttribute("data-at")) !== "end") {
    await p.waitForFunction(() => document.querySelector("[data-testid=dc-option-0]") || document.querySelector("[data-testid=dc-speak]").dataset.at === "end", null, { timeout: 40000 });
    if (!(await at("dc-option-0").count())) break;
    const text = one(await at(`dc-option-${choice}`).locator("span").first().innerText());
    await at(`dc-option-${choice}`).click();
    ok(one(await at("dc-say").locator("p").innerText()) === text, `giliran ${++turns}: jawabanku tampil di balon リナさん`);
  }
  ok(turns >= 2 && (await at("dc-continue").getAttribute("href")).includes("do=speak"), `cabang ${choice}: sampai akhir contoh, lalu tautan ke kelasnya`);
  if (!choice) {
    await at("dc-continue").click();
    await p.waitForURL((u) => u.pathname === ROOM);
    ok(true, "tombolnya membuka kelas bicara");
  }
  await p.context().close();
};

const mic = async () => {
  const p = await open(1440, "id", PAGE, () => {
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() { setTimeout(() => { const t = window.__say; this.onstart?.(); this.onresult?.({ resultIndex: 0, results: Object.assign([Object.assign([{ transcript: t, confidence: 1 }], { isFinal: true })], {}) }); this.onend?.(); }, 300); }
      stop() {} abort() {} addEventListener(n, f) { this[`on${n}`] = f; }
    };
  }), at = (id) => p.getByTestId(id);
  await at("dc-start").click();
  await at("dc-option-0").waitFor({ timeout: 30000 });
  await p.evaluate(() => { window.__say = "バナナ"; });
  await at("dc-mic").click();
  await at("dc-trouble").waitFor();
  ok((await at("dc-trouble").innerText()).includes("バナナ"), "ucapan yang tidak cocok ditulis jujur, tidak ditebak");
  await p.evaluate(() => { window.__say = "はい、元気です。先生は"; });
  await at("dc-mic").click();
  await p.waitForFunction(() => document.querySelector("[data-testid=dc-say]")?.innerText.includes("先生は"));
  await p.waitForFunction(() => !document.querySelector("[data-testid=dc-mic]") && document.querySelector("[data-testid=dc-speak]").dataset.sound === "true");
  ok(true, "ucapan yang cocok dijawab Sensei");
  // Suara lain diputar: percakapan menunggu
  await at("dc-long").click();
  await p.waitForFunction(() => document.querySelector("[data-testid=dc-speak]").dataset.sound === "false" && document.querySelector("[data-testid=dc-long]").dataset.playing === "true");
  ok(true, "hanya satu suara di halaman ini");
  await p.context().close();
};

const parts = async () => {
  const p = await open(1440), at = (id) => p.getByTestId(id);
  for (const i of [1, 2, 3, 4, 0]) {
    await at(`dc-form-${i}`).click();
    for (const s of ["dc-long", "dc-short"]) {
      await at(s).click();
      await p.waitForFunction((x) => document.querySelector(`[data-testid=${x}]`).dataset.playing === "true", s);
    }
  }
  ok(true, "lima bentuk ucap bersuara");
  for (let i = 0; i < 3; i++) {
    ok((await at("dc-quick-ask").count()) === 0, `jawab cepat ${i + 1}: tulisannya disembunyikan`);
    await at("dc-pick-0").click();
    ok((await p.locator("[data-testid=dc-quick] [data-state=right]").count()) === 1 && one(await at("dc-why").innerText()).length > 20, `jawab cepat ${i + 1}: jawaban benar dan alasannya terbuka`);
    await at("dc-quick-next").click();
  }
  const text = await p.locator(".dc").innerText();
  ok(!/gratis|tanpa biaya|diskon|\d+ siswa|—|;|kurikulum|simpul/i.test(text) && /Harga segera diumumkan|Rp/.test(await at("dc-ticket").innerText()), "harga ditulis jujur, tanpa kurikulum dan angka karangan");
  ok((await at("dc-take").getAttribute("href")) === "/register" && (await p.locator('.dc a[href="/promo"]').count()) === 2, "tombol ambil kelas dan semua paket");
  ok((await p.locator('.dc a[href="/sources#suara"]').count()) === 1, "satu tautan sumber suara");
  await at("dc-enter").click();
  await p.waitForURL((u) => u.pathname === ROOM);
  await p.locator("[data-testid=class-back]:visible").first().click();
  await p.waitForURL(`${B}${PAGE}`);
  ok(true, "Masuk kelas membuka ruangnya, dan Kembali pulang ke halaman ini");
  await p.context().close();
  const q = await open(1440, "id", `${PAGE}?level=3`);
  await q.waitForURL((u) => u.pathname === ROOM && u.searchParams.get("level") === "3");
  ok(true, "tautan ke level tertentu tetap langsung ke kelasnya");
  await q.context().close();
};

const size = async (w, l) => {
  const p = await open(w, l);
  await p.waitForFunction((t) => document.querySelector("h1")?.innerText.replace(/\s+/g, "") === t.replace(/\s+/g, ""), TITLES[l]);
  const bad = await p.evaluate(() => [...document.querySelectorAll(".dc :is(h1, h2, h3, p, b, button, a, li:not([data-who]), span, small, em)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest(".sr-only") && (r.left < -1 || r.right > innerWidth + 1 || (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1)); }).map((e) => `${e.className || e.tagName} ${e.innerText.slice(0, 24)}`));
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const tiny = w > 700 ? [] : await p.evaluate(() => [...document.querySelectorAll(".dc button:not(.mcl-back)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && Math.min(r.width, r.height) < 38; }).map((e) => e.dataset.testid));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/${l}-${w}.png`, fullPage: true });
  ok(!wide && !bad.length && !tiny.length, `${l} ${w}: tanpa geser samping, tulisan terpotong, dan tombol terlalu kecil ${[...new Set([...bad, ...tiny])]}`);
  await p.context().close();
};
const sizes = Object.keys(TITLES).map(async (l) => { for (const w of [320, 360, 390, 768, 1024, 1280, 1440]) await size(w, l); });
await Promise.all([places(), speak(0), speak(1), mic(), parts(), ...sizes]);
ok(!errors.length, `tidak ada galat halaman ${errors}`);
await browser.close();
