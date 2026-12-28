// E2E halaman depan dan ruang Smart Classroom (docs/121): JFT Kanji dari halaman depan sampai riwayat, lalu semua kelas JFT lain,
// tautan langsung ke isi kelas, tombol Back, dan lebar halaman. Butuh backend STUDENT_PORTAL_GATE=false.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const $ = (id) => `[data-testid=${id}]`;

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.addInitScript(() => { if (!localStorage.getItem("manabi.locale")) localStorage.setItem("manabi.locale", "id"); });
// Akun baru, supaya buku catatan dan progresnya benar-benar kosong (backend lokal STUDENT_PORTAL_GATE=false)
const mail = `kelas-${Date.now()}@example.com`;
ok((await page.request.post(`${B}/api/v1/auth/register`, { data: { email: mail, password: "Password123", display_name: "Rizki" } })).ok(), "akun baru dibuat");
await page.goto(`${B}/login`);
if (page.url().includes("/login")) {
  await page.fill("#identifier", mail);
  await page.fill("#password", "Password123");
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname !== "/login");
}

const HUB = `${B}/course/jft`;
const CLASS = `${HUB}/kanji`;
await page.goto(HUB); // Kembali selalu ke halaman sebelumnya (docs/140)
await page.goto(CLASS);
await page.waitForSelector($("class-dashboard"));
await page.waitForFunction(() => document.documentElement.lang === "id");
ok((await page.locator("h1:visible").allInnerTexts()).join().replace(/\s+/g, " ").trim() === "Kelas yang bisa kamu ajak bicara.", "satu judul di halaman depan");
ok((await page.locator("[role=tab], [data-testid=class-roadmap]").count()) === 0, "tab dan roadmap tidak tampil di halaman depan");
for (const x of ["participants", "chat", "dictionary", "assignments"]) ok(await page.locator($(`class-tool-${x}`)).isVisible(), `alat samping ${x} tetap ada`);
const total = /0 dari (\d+)/.exec(await page.innerText($("dash-progress")))?.[1];
ok(total > 0, `belum ada pertemuan selesai = 0 dari ${total}`);
ok(await page.locator($("dash-history-empty")).isVisible(), "riwayat kosong ditulis apa adanya");
await page.waitForSelector($("notes-empty"));
ok(true, "buku catatan kosong ditulis apa adanya");

await page.click($("dash-guide"));
await page.waitForFunction(() => document.querySelector("[data-testid=dash-guide-dialog] video")?.duration > 10);
const real = await page.evaluate(() => document.querySelector("[data-testid=dash-guide-dialog] video").duration);
ok(real > 10, `video panduan berputar (${real.toFixed(1)} detik)`);
await page.keyboard.press("Escape");

// Lama belajar dipilih di baris paling atas, lalu ikut ke ruang
await page.click($("time-10"));
ok((await page.getAttribute($("time-10"), "aria-pressed")) === "true", "10 menit dipilih");
await page.click($("virtual-class-enter"));
await page.waitForURL(/minutes=10/);

// Ruang: lima langkah, papan berisi pertemuan, sisa waktu berjalan mundur
await page.waitForSelector($("virtual-classroom"));
const heading = (await page.innerText($("board-heading"))).trim();
ok(/[ぁ-ヿ一-龯]/.test(heading), `Smartboard berisi materi pertemuan (${heading})`);
ok((await page.locator("[role=tab]").allInnerTexts()).slice(0, 5).join() === "Smartboard,Pembahasan,Latihan,Materi,Catatan", "lima tab");
ok(await page.locator($("class-roadmap")).isVisible(), "roadmap kelas ada di kiri papan");
const tool = await page.locator($("class-tool-dictionary")).boundingBox();
ok(tool.width <= 41 && tool.height <= 41, "alat di baris atas sekitar 1 cm");
ok((await page.locator(".scr-map .is-active, .scr-map .is-current").evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor))).every((c) => ["rgb(241, 239, 233)"].includes(c)), "roadmap di panel kategori tanpa warna");

// Rangkum, lalu catatannya tersimpan dan tampil di halaman depan
await page.click($("board-step-close"));
await page.fill($("board-sentence-input"), "あめが ふります。");
await page.click($("board-finish"));
await page.click($("virtual-tab-notes"));
await page.waitForFunction(() => document.querySelector("[data-testid=virtual-panel-notes]")?.innerText.includes("あめが ふります。"));
ok(true, "kalimat siswa masuk ke Catatan");
await page.click($("virtual-class-exit"));
await page.waitForSelector($("note-row"));
ok((await page.innerText($("dash-progress"))).includes(`1 dari ${total}`), `pertemuan selesai = 1 dari ${total}`);
ok((await page.innerText($("dash-notes"))).includes("あめが ふります。"), "buku catatan di halaman depan berisi kalimatnya");
await page.reload();
await page.waitForSelector($("note-row"));
ok(true, "catatan tetap ada setelah dimuat ulang");
await page.click($("goal-5"));
ok(/5/.test(await page.innerText($("dash-goal"))), "tujuan mingguan dihitung");
await page.click($("class-back"));
await page.waitForURL(HUB);
ok(true, "Back dari halaman depan ke halaman program");

// Kamus di Introduce to Japanese: kata di papan mengikuti arti di pelajarannya. Kelas itu tanpa halaman depan (docs/163)
const INTRO = `${B}/course/introduce-to-japanese/class`;
await page.goto(`${INTRO}?view=class&tab=board&lesson=h6`);
await page.waitForSelector($("virtual-classroom"));
await page.click($("class-tool-dictionary"));
await page.waitForSelector($("dictionary-word"));
await page.locator($("dictionary-word"), { hasText: "あめ" }).click();
ok((await page.innerText($("dictionary-card"))).includes("雨"), "あめ di pelajaran hujan = 雨");
await page.click($("class-tool-dictionary"));
await page.click($("board-step-form"));
await page.waitForSelector($("intro-live-board"));
await page.click($("board-step-scene"));
await page.locator($("board-sentence")).first().waitFor();
await page.click($("board-step-try"));
await page.locator("[data-testid=board-option][data-right=true]").click();
ok(true, "langkah Bentuk, Situasi, dan Coba berjalan");
ok((await page.locator('a[href^="/analytics"], a[href^="/planner"]').count()) === 0, "tanpa tautan ke halaman Analitik dan Study Planner lama");

const PATHS = ["grammar", "vocabulary", "reading", "choukai", "kanji"].map((c) => `/course/jft/${c}`);
for (const width of [1440, 390]) {
  await page.setViewportSize({ width, height: 900 });
  for (const path of PATHS) {
    await page.goto(`${B}${path}`);
    await page.waitForSelector(".smr-seat");
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const over = document.documentElement.scrollWidth - window.innerWidth;
      const red = [...document.querySelectorAll(".mcl-scope *")].filter((n) => !n.matches(".scr-stamp, .smr-top h1 span") && [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim())).filter((n) => { // cap よくできました dan judul kuas (docs/162) memang merah
        const [a, b, c] = getComputedStyle(n).color.match(/\d+/g).map(Number);
        return a > 150 && b < 110 && c < 110;
      }).length;
      // .sr-only memang 1 px (hanya untuk pembaca layar), jadi bukan teks terpotong.
      const cut = [...document.querySelectorAll(".scr-go *, .scr-own *:not(.sr-only)")].filter((n) => !n.matches(".scr-book-head, svg *") && n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0 && getComputedStyle(n).display !== "inline" && !/auto|scroll/.test(getComputedStyle(n).overflowX)).length;
      return { over, red, cut };
    });
    ok(r.over <= 0 && r.red === 0 && r.cut === 0, `${path} (${width}px) rapi, tanpa teks merah ${r.over > 0 || r.red || r.cut ? JSON.stringify(r) : ""}`);
  }
}
// Masuk Smart Classroom di halaman JFT lewat halaman depan kelasnya dulu (user 2026-12-25)
await page.setViewportSize({ width: 1440, height: 900 });
for (const [hub, id] of [["/course/jft", "jft-start"]]) {
  await page.goto(B + hub);
  await page.waitForLoadState("networkidle");
  await page.click($(id));
  await page.waitForSelector($("virtual-class-enter"));
  ok((await page.locator($("virtual-classroom")).count()) === 0, `${hub}: tombol masuk membuka halaman depan dulu`);
  await page.click($("virtual-class-enter"));
  await page.waitForSelector($("virtual-classroom"));
  await page.goBack();
  await page.waitForSelector($("virtual-class-enter"));
  ok(true, `${hub}: dari halaman depan masuk ke ruang, Kembali ke halaman depan`);
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
