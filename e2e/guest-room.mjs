// E2E Smart Classroom untuk tamu (docs/166): dari menu Jelajahi langsung ke ruang kelas di materi contoh, dua materi pertama setiap level
// terbuka, materi lain dan tab siswa berisi ajakan mendaftar, dan server menolak isi yang terkunci. Juga akun tanpa program dan sesi yang berakhir.
// Butuh backend lokal STUDENT_PORTAL_GATE=true dan KEYS=hasil class-entry-seed.py. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { OUT } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
// [kelas, alamat menu, ruang, awalan kunci, parameter pelajaran, baris roadmap]
const CLASSES = [
  ["intro", "/course/introduce-to-japanese", "/course/introduce-to-japanese/class", "lesson:intro-", "lesson", "[data-testid^=roadmap-lesson-]"],
  ["vocabulary", "/kanji-vocabulary", "/vocabulary/learn", "vocab:", "word", "[data-testid=vocabulary-row]"],
  ["kanji", "/kanji-vocabulary", "/kanji/learn", "kanji:", "char", "[data-testid=kanji-row]"],
  ["grammar", "/grammar", "/grammar/learn", "grammar:", "point", "[data-testid=grammar-point-row]"],
  ["reading", "/practice/reading", "/practice/reading/class", "lesson:reading-", "lesson", "[data-testid=reading-row]"],
  ["choukai", "/practice/choukai", "/practice/choukai/learning/class", "lesson:choukai-", "talk", "[data-testid^=choukai-row-]"],
];
const EXPLAINED = { vocabulary: "kv-go-words", kanji: "kv-go-kanji", intro: "intro-enter", grammar: "grammar-enter", reading: "rc-enter", choukai: "dc-enter" };
const browser = await chromium.launch();
const errors = [];
const open = async (name, width = 1440, locale = "id") => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 780 : 900 }, locale: "id-ID", hasTouch: width < 800 });
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
  return { ctx, page, at: (id) => page.getByTestId(id) };
};
const tidy = async (page, m) => ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${m}: tanpa geser samping`);
const shot = (page, name) => OUT && page.screenshot({ path: `${OUT}/tamu-${name}.png` });
const free = new Set(await (await fetch(`${B}/api/v1/study/explainers/free`)).json());

/** Dari menu Jelajahi sampai ruang kelas, untuk satu pengunjung. */
const tour = async (who, width, locale, before) => {
  const { ctx, page, at } = await open(who, width, locale);
  const calls = [];
  page.on("response", (r) => r.url().includes("/api/v1/") && r.status() === 403 && calls.push(r.url()));
  if (before) await before(ctx, page);
  for (const [id, door, path, prefix, param, rows] of CLASSES) {
    const m = `${who} ${width} ${locale} ${id}`;
    await page.goto(`${B}/`);
    await page.locator("[data-testid=lp-explore]:visible").first().click();
    await page.locator(`[data-testid=lp-panel] a[href="${door}"]`).first().click();
    if (EXPLAINED[id]) await at(EXPLAINED[id]).first().click();
    await page.waitForURL((u) => u.pathname === path && u.searchParams.get("view") === "class");
    await at("virtual-classroom").waitFor();
    const u = new URL(page.url());
    ok(free.has(prefix + u.searchParams.get(param)), `${m}: ruang kelas terbuka di materi contoh (${u.search})`);
    ok((await at("guest-lock").count()) === 0, `${m}: materinya tidak terkunci`);
    ok((await page.locator("[data-testid^=class-tool-], [data-testid=class-chat-open]").count()) === 0, `${m}: tanpa Chat dan alat siswa`);
    await tidy(page, m);
    await at("virtual-tab-board").click();
    await at("class-board").waitFor();
    await at("board-next").click();
    ok((await at("class-board").getAttribute("data-step")) === "form", `${m}: langkah papan bisa dibuka`);
    await tidy(page, `${m} papan`);
    await shot(page, `${id}-papan-${width}-${locale}`);
    for (const tab of ["practice", "materials", "notes"]) {
      if (tab === "materials") { await at("virtual-tab-board").click(); await at("board-material-list").click(); }
      else await at(`virtual-tab-${tab}`).click();
      await at("guest-lock").waitFor();
    }
    ok(true, `${m}: Latihan, Materi, dan Catatan berisi ajakan mendaftar`);
    // Roadmap: ada yang bertanda Contoh dan ada yang terkunci
    await at("virtual-tab-board").click();
    if (!(await at("class-roadmap").count())) await at("roadmap-show").click();
    await page.locator(rows).first().waitFor();
    ok((await page.locator(`${rows} [data-testid=row-sample]`).count()) >= 1, `${m}: materi contoh bertanda di roadmap`);
    const locked = page.locator(`${rows}:has([data-testid=row-locked])`);
    if (id === "choukai") {
      ok((await locked.count()) === 0, `${m}: semua percakapan level ini materi contoh`);
      continue;
    }
    // Dua materi pertama bisa memenuhi modul yang terbuka: buka modul terakhir
    if (!(await locked.count())) await page.locator("[data-testid=class-roadmap] .mcl-group-toggle[aria-expanded=false]:not(:disabled)").last().click();
    await locked.first().click();
    await at("guest-lock").waitFor();
    await tidy(page, `${m} terkunci`);
    await shot(page, `${id}-kunci-${width}-${locale}`);
    const join = await at("guest-lock-join").getAttribute("href");
    ok(join === (who === "tamu" ? "/register" : "/program"), `${m}: ajakannya ke ${join}`);
    await at("guest-lock-sample").click();
    await page.waitForURL((x) => free.has(prefix + x.searchParams.get(param)));
    await at("virtual-classroom").waitFor();
    ok((await at("guest-lock").count()) === 0, `${m}: tombol materi contoh membuka materi contoh lagi`);
  }
  ok(calls.length === 0, `${who} ${width} ${locale}: halaman tidak pernah meminta isi yang terkunci (${calls[0] ?? "bersih"})`);
  await ctx.close();
};

const finish = async () => {
  const { ctx, page, at } = await open("selesai");
  const saves = [];
  page.on("request", (r) => r.method() !== "GET" && /\/(notes|state|status)\b/.test(r.url()) && saves.push(r.url()));
  await page.goto(`${B}/practice/reading/class?level=5&lesson=n5-1&tab=board`);
  await at("class-board").waitFor();
  while (await at("board-next").count()) await at("board-next").click();
  await at("board-sentence-input").fill("わたしの文です。");
  await at("board-finish").click();
  await page.getByText("Catatanmu tersimpan setelah kamu menjadi siswa").waitFor();
  ok(saves.length === 0, "tamu: pelajaran bisa diselesaikan tanpa menyimpan apa pun di server");
  await ctx.close();
};

/** Sesi berakhir: penandanya masih ada, tokennya tidak bisa diperbarui. */
const ended = async () => {
  const { ctx, page, at } = await open("sesi berakhir");
  await ctx.addCookies([{ name: "jlpt_session", value: "1", url: B }]);
  await page.goto(`${B}/kanji/learn`);
  await at("virtual-classroom").waitFor();
  ok((await at("guest-join").count()) === 1 && (await at("guest-lock").count()) === 0, "sesi berakhir: ruang kelas terbuka sebagai tamu");
  await ctx.close();
};

const server = async () => {
  const get = async (p, init) => (await fetch(`${B}/api/v1/${p}`, init)).status;
  const all = await (await fetch(`${B}/api/v1/grammar`)).json();
  const shut = all.find((g) => !free.has(`grammar:${g.id}`));
  ok((await get(`grammar/${shut.id}`)) === 403, "server: isi pola yang terkunci ditolak");
  ok((await get(`study/explainers/videos?key=grammar:${shut.id}`)) === 403, "server: video materi terkunci ditolak");
  ok((await get("kanji-library/kanji/%E9%AC%B1")) === 403, "server: isi kanji yang terkunci ditolak");
  const json = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  for (const [p, init] of [["study/tts", json({ text: "あ" })], ["study/explain", json({ text: "あ" })], ["study/notes?course=grammar"], ["questions"], ["ai/tutor/messages", json({})]])
    ok([401, 403].includes(await get(p, init)), `server: ${p} tetap khusus siswa`);
};

/** Berkas suara, video, dan huruf bukan halaman: tamu tidak boleh dialihkan ke /login, kalau tidak suaranya gagal diputar. */
const files = async () => {
  for (const p of ["choukai/g0.mp3", "choukai/c0.mp3", "intro/suara.m4a", "classroom/guide.mp4"]) {
    const r = await fetch(`${B}/${p}`, { redirect: "manual", headers: { Range: "bytes=0-99" } });
    ok([200, 206].includes(r.status) && /^(audio|video)\//.test(r.headers.get("content-type") ?? ""), `tamu: ${p} bisa diputar (${r.status})`);
  }
};

await files();
await server();
await tour("tamu", 1440, "id");
await tour("tamu", 390, "en");
await tour("tamu", 360, "ja");
await tour("tanpa program", 1440, "id", async (ctx) => {
  const r = await ctx.request.post(`${B}/api/v1/auth/register`, { data: { email: `contoh-${Date.now()}@example.com`, password: "Password123", display_name: "Uji Contoh" } });
  if (!r.ok()) throw new Error(await r.text());
});
await finish();
await ended();
ok(errors.length === 0, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
