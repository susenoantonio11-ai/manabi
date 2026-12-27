// E2E modul Kanji di Smart Classroom (docs/71): hub /kanji hanya pintu masuk, semua fitur modul ada di dashboard Kanji
// Learning, dan papan Kanji Interaktif (5 langkah) berjalan sampai tamat dengan data nyata. Butuh akun admin dan seed.
// OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: OUT ? 2 : 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const shot = async (name, sel) => { if (OUT) { await page.waitForTimeout(500); await (sel ? page.locator(sel) : page).screenshot({ path: `${OUT}/${name}.png`, ...(sel ? {} : { fullPage: true }) }); } };
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");
const api = async (p) => (await page.request.get(`${B}/api/v1/kanji-library/${p}`)).json();

const first = [...(await api("modules")).modules[0].chars][0];
await page.request.post(`${B}/api/v1/kanji-library/kanji/${encodeURIComponent(first)}/status`, { data: { status: "not_started" } });

// Halaman program: pintu ke kelas, tanpa daftar modul (docs/112, rincian: e2e/kanji-master.mjs)
await page.goto(`${B}/kanji`);
await page.waitForSelector($("kanji-door"));
for (const x of ["kanji-enter-room", "kanji-plan"]) ok(await page.locator($(x)).isVisible(), `hub: ${x}`);
for (const x of ["kanji-modules", "kanji-finder", "kanji-origin-feature", "kanji-progress"]) ok(!(await page.locator($(x)).count()), `hub tidak lagi memuat ${x}`);
await shot("hub-desktop");
await page.goto(`${B}/kanji/learn?level=5&view=dashboard`);

// Dashboard: semua fitur pindahan
await page.waitForSelector($("kanji-open-tile"));
for (const x of ["class-dashboard", "kanji-modules", "kanji-finder", "kanji-origin-feature", "kanji-progress"]) ok(await page.locator($(x)).isVisible(), `dashboard: ${x}`);
ok((await page.locator($("kanji-open-tile")).count()) === 50, "modul terbuka memuat 50 kanji");
await page.click($("dokkai-level-0"));
const { modules } = await api("modules");
ok((await page.locator($("kanji-module-card")).count()) === modules.length, `semua ${modules.length} modul tampil`);
await page.click($("dokkai-level-5"));
await page.locator($("kanji-module-card")).nth(1).click();
await page.waitForFunction((c) => document.querySelector("[data-testid=kanji-open-tile]")?.textContent === c, [...modules[1].chars][0]);
ok(/2/.test(await page.innerText($("dash-module"))), "pilih modul mengganti modul di dashboard");
await shot("dashboard-desktop");

// Ruang: ketuk kanji di dashboard langsung membuka papan Kanji Interaktif
await page.goto(`${B}/kanji/learn?module=1&view=dashboard`);
await page.locator($("kanji-open-tile")).first().click();
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("vk-stroke-svg"));
ok((await page.locator($("kanji-board-tile")).count()) === 10, "10 kanji pertemuan ada di bawah papan");
ok(await page.locator($("virtual-board-live")).getAttribute("aria-selected") === "true", "Kanji Interaktif tampil pertama");
await page.waitForTimeout(3500);
await shot("ruang-lihat-desktop", $("virtual-classroom"));
await page.click($("kanji-board-next"));

// Menulis: jalur KanjiVG diikuti tetikus, goresan demi goresan
const write = async () => {
  await page.waitForSelector($("vk-practice-svg"));
  await page.locator($("vk-practice-svg")).scrollIntoViewIfNeeded();
  for (let i = 0; i < 40; i++) {
    if ((await page.locator($("vk-practice-feedback")).innerText().catch(() => "")).includes("selesai")) break;
    if (await page.locator(`${$("kanji-step-write")}[data-done=true]`).count()) break;
    const pts = await page.evaluate((n) => {
      const svg = document.querySelector("[data-testid=vk-practice-svg]");
      const p = svg.querySelectorAll("path")[n];
      const m = svg.getScreenCTM();
      const len = p.getTotalLength();
      return Array.from({ length: 9 }, (_, j) => { const q = p.getPointAtLength((len * j) / 8); return [q.x * m.a + m.e, q.y * m.d + m.f]; });
    }, i);
    await page.mouse.move(...pts[0]);
    await page.mouse.down();
    for (const q of pts.slice(1)) await page.mouse.move(...q);
    await page.mouse.up();
    if (i === 1) await shot("ruang-tulis-desktop", $("kanji-live-board"));
  }
  await page.waitForSelector(`${$("kanji-step-write")}[data-done=true]`);
};
await write();
ok(true, `menulis ${first} sampai selesai tercatat`);
await page.click($("kanji-board-next"));
await page.waitForSelector(`${$("kanji-live-board")} ${$("kanji-origin")} >> text=/Sumber dan lisensi|Sources and licences|出典とライセンス|tidak mengarang/`);
ok(true, "asal-usul tampil dengan tautan sumber (atau status kosong jujur)");
await shot("ruang-asal-desktop", $("kanji-live-board"));
await page.click($("kanji-board-next"));
await page.waitForSelector($("kanji-board-word"));
const words = await page.locator($("kanji-board-word")).count();
for (let i = 0; i < words; i++) { await page.locator($("kanji-board-word")).nth(i).click(); if (i === 2) await shot("ruang-kosakata-desktop", $("kanji-live-board")); }
await page.waitForSelector(`${$("kanji-step-words")}[data-done=true]`);
ok(true, `${words} kartu kosakata dibalik`);
await page.click($("kanji-board-next"));

// Tantangan: satu pasangan salah, lalu semua benar; hasilnya masuk status belajar
await page.waitForSelector($("kanji-match-l"));
const chars = await page.locator($("kanji-match-l")).evaluateAll((xs) => xs.map((x) => x.dataset.char));
ok(chars.length === 5 && chars.includes(first), "5 pasangan, kanji yang dipelajari ikut");
const tap = (s, c) => page.click(`${$(`kanji-match-${s}`)}[data-char="${c}"]`);
await tap("l", chars[0]); await tap("r", chars[1]);
await tap("l", chars[0]); await tap("r", chars[0]);
await shot("ruang-tantangan-desktop", $("kanji-live-board"));
const saved = page.waitForResponse((r) => r.url().includes("/review") && r.request().method() === "POST" && decodeURIComponent(r.url()).includes(chars[4]));
for (const c of chars.slice(1)) { await tap("l", c); await tap("r", c); }
ok((await saved).ok(), "hasil tantangan tersimpan di server");
await page.waitForSelector($("kanji-match-over"));
ok((await api(`kanji/${encodeURIComponent(chars[0])}`)).status !== "not_started", "status kanji berubah");
await page.click($("kanji-board-next"));
await page.waitForSelector($("kanji-board-mastered"));
await page.waitForTimeout(1500);
await shot("ruang-selesai-desktop", $("virtual-classroom"));
await page.click($("kanji-board-mastered"));
await page.waitForFunction(() => !document.querySelector("[data-testid=kanji-board-mastered]"));
ok((await api(`kanji/${encodeURIComponent(first)}`)).status === "mastered", `${first} ditandai dikuasai`);
await page.click($("kanji-board-next-kanji"));
await page.waitForFunction((c) => document.querySelector("[data-testid=kanji-board-tile][aria-current]")?.textContent === c, [...modules[0].chars][1]);
ok(await page.locator($("virtual-classroom")).isVisible(), "kanji berikutnya tanpa keluar ruang");

// Tab lain di ruang tetap bekerja
await page.click($("virtual-board-lesson"));
await page.waitForSelector(".scr-board");
ok((await page.locator($("virtual-board-free")).count()) === 0, "coret bebas tidak lagi di Smartboard");
await page.click($("virtual-tab-notes"));
await page.waitForSelector($("note-drawing"));
await page.click($("virtual-tab-practice"));
for (const x of ["flashcard", "writing", "quiz"]) { await page.click($(`kanji-drill-${x}`)); await page.waitForSelector($(`practice-setup-${x}`)); }
ok(await page.locator($("virtual-classroom")).isVisible(), "flashcard, menulis, dan kuis bisa dipakai di dalam ruang");
await page.click($("virtual-class-exit"));
await page.waitForSelector($("class-dashboard"));
ok(true, "keluar kembali ke dashboard");

// Ponsel: tanpa geser samping
await page.setViewportSize({ width: 390, height: 844 });
for (const [name, path] of [["hub-hp", "/kanji"], ["dashboard-hp", "/kanji/learn?module=1&view=dashboard"]]) {
  await page.goto(`${B}${path}`);
  await page.waitForSelector(name === "hub-hp" ? $("kanji-hub") : $("kanji-open-tile"));
  ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, `${path} tanpa geser samping`);
  await shot(name);
}
await page.locator($("kanji-open-tile")).nth(2).click();
await page.click($("board-step-form")); // papan interaktif ada di langkah Bentuk (docs/121)
await page.waitForSelector($("vk-stroke-svg"));
await page.waitForTimeout(2500);
for (const s of ["look", "write", "origin", "words", "match"]) {
  await page.click($(`kanji-step-${s}`));
  await page.waitForTimeout(400);
  ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, `ponsel: langkah ${s} tanpa geser samping`);
  await shot(`ruang-${s}-hp`, $("kanji-live-board"));
}
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
