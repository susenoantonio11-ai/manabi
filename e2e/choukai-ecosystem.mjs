// E2E ekosistem Choukai (docs/53, daftar paket JLPT pindah ke /course/jlpt/choukai di docs/54): hub /practice/choukai (banner, dua kartu, manfaat, level, progres), Choukai Learning
// (daftar + filter + tab Riwayat, workspace, kelas di ClassShell: roadmap per sumber hide/unhide, audio klip asli dengan
// kecepatan 0.5x-2x + ulangi, transkrip dan furigana ON/OFF terpisah, cue transkrip memindah audio, jawaban tersimpan di
// sesi Learning Mode, Slide, Latihan, Chat hanya saat diklik), Choukai Practice (soal 聴解 Learning Materials, audio di
// atas, pilihan di bawah, transkrip baru setelah menjawab), JFT jujur, tautan lama ?material= diteruskan, tanpa teks merah.
// Butuh akun admin (gerbang Student Portal) dan paket listening yang dipublish (Content Studio -> QB -> Learning Material).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const LEVEL = process.env.LEVEL || "1";
const SHOTS = process.env.SHOTS || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");
const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

// Hub
await page.goto(`${B}/practice/choukai?level=${LEVEL}`);
await page.waitForSelector("[data-testid=choukai-hub]");
ok(await page.locator(".mnb-scene").count() === 1, "banner pemandangan tetap di hub");
ok(await page.locator(`[data-testid=dokkai-level-${LEVEL}][aria-checked=true]`).count() === 1, `level N${LEVEL} terpilih dari URL`);
for (const id of ["choukai-card-learning", "choukai-card-practice", "choukai-benefits", "choukai-progress", "choukai-history", "choukai-recs"])
  ok(await page.locator(`[data-testid=${id}]`).isVisible(), `hub: ${id}`);
await page.waitForSelector("[data-testid=choukai-hub-cat-daily]");
ok(true, "kartu Choukai Learning berisi kategori praktis (docs/54)");
await page.waitForTimeout(800);
await shot("hub-d");

// Paket listening JLPT (dulu daftar Choukai Learning, sejak docs/54 di area JLPT)
await page.click("[data-testid=choukai-hub-jlpt-packages]");
await page.waitForURL(`**/course/jlpt/choukai?level=${LEVEL}`);
await page.waitForSelector("[data-testid=choukai-row]");
ok(await page.locator("[data-testid=choukai-source] option").count() >= 2, "filter sumber berisi sumber nyata");
await page.selectOption("[data-testid=choukai-duration]", "medium");
ok(await page.locator("[data-testid=choukai-row]").count() === 0, "filter durasi menyaring (paket uji di luar 10-30 menit tidak termasuk)");
await page.selectOption("[data-testid=choukai-duration]", "");
await page.click("[data-testid=choukai-view-history]");
await page.waitForURL("**view=history**");
await page.click("[data-testid=choukai-view-all]");
await page.waitForSelector("[data-testid=choukai-workspace]");
await shot("library-d");
await page.click("[data-testid=choukai-class-link]");
await page.waitForURL("**/practice/choukai/learning/class?material=*");
await page.click("[data-testid=dash-open-class]"); // dari dashboard kelas (docs/69) ke isi kelas

// Kelas Choukai Learning
await page.waitForSelector("[data-testid=choukai-learn-lesson]");
ok(await page.locator("[data-testid=class-shell] [data-testid=class-back]").isVisible(), "Back ada");
ok(await page.locator("[data-testid=choukai-source-1] [data-testid=choukai-learn-q]").count() > 0, "roadmap per sumber: paket aktif berisi soal");
ok(await page.locator("[data-testid=choukai-learn-q]").count() < 20, "roadmap tidak menampilkan semua soal sekaligus (Mondai lain tertutup)");
await page.click("[data-testid=roadmap-hide]");
ok(await page.locator("[data-testid=class-roadmap]").count() === 0, "roadmap disembunyikan");
await page.click("[data-testid=roadmap-show]");
await page.waitForSelector("[data-testid=class-roadmap]");
ok(await page.locator("[data-testid=choukai-learn-q][aria-current=step]").count() === 1, "soal aktif tetap terpilih");
await page.waitForFunction(() => !document.querySelector("[data-testid=clip-play]")?.disabled);
ok(await page.locator("button:has-text('0.5x')").count() === 1 && await page.locator("button:has-text('2x')").count() === 1, "kecepatan 0.5x sampai 2x");
await page.click("[data-testid=clip-loop]");
ok(await page.locator("[data-testid=clip-loop][aria-pressed=true]").count() === 1, "ulangi klip bisa dinyalakan");
await page.waitForSelector("[data-testid=choukai-cue]");
await page.locator("[data-testid=choukai-cue]").nth(1).click();
await page.waitForTimeout(700);
const t = await page.evaluate(() => document.querySelector("audio")?.currentTime ?? 0);
ok(t > 0, `klik cue transkrip memindah audio (t=${t.toFixed(1)})`);
await page.evaluate(() => document.querySelector("audio")?.pause());
await page.waitForSelector("[data-testid=choukai-transcript] rt");
ok(true, "furigana tampil di atas kanji transkrip");
await page.click("[data-testid=choukai-toggle-furigana]");
ok(await page.locator("[data-testid=choukai-transcript] rt").count() === 0, "furigana bisa disembunyikan, transkrip tetap");
await page.click("[data-testid=choukai-toggle-transcript]");
ok(await page.locator("[data-testid=choukai-transcript]").count() === 0 && await page.locator("[data-testid=choukai-transcript-hidden]").isVisible(), "transkrip bisa disembunyikan terpisah");
await page.click("[data-testid=choukai-toggle-transcript]");
await page.click("[data-testid=choukai-toggle-furigana]");
await page.locator("[data-testid=choukai-option]").first().click();
await page.waitForSelector("[data-testid=choukai-feedback]");
ok(true, "jawaban dinilai dan pembahasan tampil");
await page.waitForTimeout(2500); // simpan otomatis ke sesi Learning Mode
await shot("learn-class-d");
await page.reload();
await page.waitForSelector("[data-testid=choukai-feedback]");
ok(true, "jawaban tersimpan di sesi Learning Mode (tetap ada setelah muat ulang)");
await page.click("[data-testid=choukai-learn-next]");
await page.waitForFunction(() => new URL(location.href).searchParams.get("q"));
ok(await page.locator("[data-testid=choukai-feedback]").count() === 0, "pindah ke soal berikutnya");
await page.click("[data-testid=class-tab-slide]");
await page.waitForSelector("[data-testid=class-panel-slide] [data-testid=slide-reader]");
ok(true, "tab Slide memakai SlideReader");
await page.click("[data-testid=class-tab-practice]");
await page.waitForSelector("[data-testid=choukai-learn-summary]");
ok(await page.locator("[data-testid=choukai-learn-exam]").count() === 1, "Latihan: tautan Exam Mode");
ok(await page.locator("[data-testid=class-chat-panel]").count() === 0, "chat tidak tampil sebelum diklik");
await page.click("[data-testid=class-tool-chat]");
await page.waitForSelector("[data-testid=class-chat-panel]");
ok(true, "chat terbuka setelah ikon Chat diklik");

// Practice
await page.goto(`${B}/practice/choukai/practice?level=${LEVEL}&view=class`);
await page.waitForSelector("[data-testid=dokkai-option], [data-testid=choukai-practice-empty]");
if (await page.locator("[data-testid=dokkai-option]").count()) {
  ok(await page.locator("[data-testid=choukai-practice-audio]").isVisible(), "audio soal di atas pilihan jawaban");
  const audioY = (await page.locator("[data-testid=choukai-practice-audio]").boundingBox()).y;
  const optY = (await page.locator("[data-testid=dokkai-option]").first().boundingBox()).y;
  ok(audioY < optY, "pilihan jawaban berada di bawah audio");
  ok(await page.locator("[data-testid=choukai-practice-script]").count() === 0, "transkrip tidak tampil sebelum menjawab");
  await shot("practice-d");
  await page.locator("[data-testid=dokkai-option]").first().click();
  await page.waitForSelector("[data-testid=dokkai-feedback]");
  ok(true, "jawaban dinilai mesin sesi latihan + umpan balik");
} else ok(true, "tidak ada materi 聴解: status kosong jujur");
await page.goto(`${B}/practice/choukai/practice?level=jft&view=class`);
await page.waitForSelector("[data-testid=dokkai-option], [data-testid=choukai-practice-empty]");
ok(true, "kategori JFT terbuka (soal nyata atau status kosong jujur)");

// Tautan lama Listening Studio
const mat = new URL(page.url()).searchParams.get("material");
await page.goto(`${B}/practice/choukai?material=abc`);
await page.waitForURL("**/course/jlpt/choukai?material=abc");
ok(!mat, "tautan lama ?material= diteruskan ke daftar paket JLPT");

// Teks merah
for (const path of [`/practice/choukai?level=${LEVEL}`, `/practice/choukai/learning`, `/course/jlpt/choukai`, `/practice/choukai/learning/class`, `/practice/choukai/practice?level=${LEVEL}`]) {
  await page.goto(`${B}${path}`);
  await page.waitForTimeout(2000);
  const red = await page.evaluate(() => [...document.querySelectorAll(".mcl-scope *")].filter((e) => {
    if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
    const m = getComputedStyle(e).color.match(/\d+/g).map(Number);
    return m[0] > 150 && m[1] < 90 && m[2] < 90 && !e.closest(".dk-btn,.mcl-tab-add,.bg-primary,.gr-pill");
  }).map((e) => e.textContent.trim().slice(0, 30)));
  ok(red.length === 0, `tidak ada teks merah di ${path} ${red.join("|")}`);
}

// Mobile 390
if (SHOTS) {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, storageState: await ctx.storageState() });
  const p = await m.newPage();
  for (const [name, path, sel] of [["hub-m", `/practice/choukai?level=${LEVEL}`, "[data-testid=choukai-hub-cat-daily]"], ["library-m", "/course/jlpt/choukai", "[data-testid=choukai-row]"], ["learn-class-m", "/practice/choukai/learning/class", "[data-testid=choukai-learn-lesson]"], ["practice-m", `/practice/choukai/practice?level=${LEVEL}`, "[data-testid=dokkai-option]"]]) {
    await p.goto(`${B}${path}`);
    await p.waitForSelector(sel);
    await p.waitForTimeout(800);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(over <= 1, `${name}: tanpa geser horizontal (${over}px)`);
    await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  }
  await m.close();
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
