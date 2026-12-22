// E2E ekosistem Grammar (docs/51): hub /grammar (banner, level, dua kartu, jadwal, progres), Grammar Learning di
// ClassShell (roadmap hide/unhide, pindah pola, status belajar tersimpan, furigana on/off, tab Slide/Latihan, Chat
// hanya saat diklik), Grammar Practice (QuestionBlock bersama Dokkai, testid dokkai-option) (soal 文法 dari Learning Materials, pilihan di bawah soal, umpan balik setelah
// menjawab), tautan lama (/grammar?id=, /grammar/library) diteruskan ke Grammar Learning atau hub, dan tidak ada teks merah.
// Butuh akun admin (gerbang Student Portal) dan pola di Grammar Library (scripts.seed). Grammar Practice memakai
// materi 文法 yang sudah dipublikasikan; tanpa materi, halaman harus menampilkan status kosong yang jujur.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const LEVEL = process.env.LEVEL || "4";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("[data-testid=auth-submit]");
await page.waitForURL((u) => !u.pathname.startsWith("/login"));

// Hub
await page.goto(`${B}/grammar?level=${LEVEL}`);
await page.waitForSelector("[data-testid=grammar-hub]");
ok(await page.locator(".mnb-scene").count() === 1, "banner pemandangan tetap di hub");
ok(await page.locator(`[data-testid=dokkai-level-${LEVEL}][aria-checked=true]`).count() === 1, `level N${LEVEL} terpilih dari URL`);
for (const id of ["grammar-card-learning", "grammar-card-practice", "grammar-plan", "grammar-progress", "grammar-history", "grammar-next"])
  ok(await page.locator(`[data-testid=${id}]`).isVisible(), `hub: ${id}`);
ok((await page.locator("[data-testid=grammar-plan] a").getAttribute("href")) === "/planner", "jadwal ke Jadwal Belajar yang sudah ada");

// Learning
await page.click("[data-testid=grammar-open-learning]");
await page.waitForURL(`**/grammar/learn?level=${LEVEL}`);
await page.click("[data-testid=dash-open-class]"); // dari dashboard kelas (docs/69) ke isi kelas
await page.waitForSelector("[data-testid=grammar-lesson]");
ok(await page.locator("[data-testid=class-shell] [data-testid=class-back]").isVisible(), "Back ada");
const first = await page.locator("[data-testid=grammar-pattern]").innerText();
await page.click("[data-testid=roadmap-hide]");
ok(await page.locator("[data-testid=class-roadmap]").count() === 0, "roadmap disembunyikan");
await page.click("[data-testid=roadmap-show]");
await page.waitForSelector("[data-testid=class-roadmap]");
ok(await page.locator("[data-testid=grammar-point-row][aria-current=step]").count() === 1, "pola aktif tetap terpilih");
await page.click("[data-testid=grammar-status-familiar]");
await page.waitForSelector("[data-testid=grammar-status-familiar][aria-checked=true]");
const id = new URL(page.url()).searchParams.get("point") ?? (await (await page.request.get(`${B}/api/v1/grammar?level=${LEVEL}`)).json()).find((g) => first.startsWith(g.pattern))?.id;
const st = (await (await page.request.get(`${B}/api/v1/grammar/${id}`)).json()).state;
ok(st.status === "familiar" && st.last_studied_at, "status belajar tersimpan di backend");
await page.click("[data-testid=grammar-furigana]");
ok(await page.locator("[data-testid=grammar-example] rt").count() === 0, "furigana bisa disembunyikan");
await page.click("[data-testid=grammar-furigana]");
await page.click("[data-testid=class-tab-slide]");
await page.waitForSelector("[data-testid=class-panel-slide]");
await page.click("[data-testid=class-tab-practice]");
await page.waitForSelector("[data-testid=grammar-drill]");
if (await page.locator("[data-testid=grammar-drill-start]").count()) {
  await page.click("[data-testid=grammar-drill-start]");
  await page.locator("[data-testid=grammar-drill] [data-testid=dokkai-option]").first().click();
  await page.waitForSelector("[data-testid=grammar-drill] [data-testid=dokkai-feedback]");
  ok(true, "latihan pola: soal terhubung ke pola dinilai");
} else ok(true, "pola tanpa soal terhubung: pesan jujur");
ok(await page.locator("[data-testid=class-chat-panel]").count() === 0, "chat tidak tampil sebelum diklik");
await page.click("[data-testid=class-tool-chat]");
await page.waitForSelector("[data-testid=class-chat-panel]");
ok(true, "chat terbuka setelah ikon Chat diklik");

// Practice
await page.goto(`${B}/grammar/practice?level=${LEVEL}&view=class`);
await page.waitForSelector("[data-testid=dokkai-option], [data-testid=grammar-practice-empty]");
if (await page.locator("[data-testid=dokkai-option]").count()) {
  await page.locator("[data-testid=dokkai-option]").first().click();
  await page.waitForSelector("[data-testid=dokkai-feedback]");
  ok(true, "jawaban dinilai mesin sesi latihan + umpan balik");
} else ok(true, "tidak ada materi 文法: status kosong jujur");
await page.goto(`${B}/grammar/practice?level=jft&view=class`);
await page.waitForSelector("[data-testid=dokkai-option], [data-testid=grammar-practice-empty]");
ok(true, "kategori JFT terbuka");

// Tautan lama
await page.goto(`${B}/grammar?id=${id}`);
await page.waitForURL(`**/grammar/learn?point=${id}&level=${LEVEL}`);
ok(true, "tautan lama /grammar?id= dibuka di Grammar Learning dengan level yang benar");
await page.goto(`${B}/grammar/library?id=${id}`);
await page.waitForURL((u) => u.pathname === "/grammar/learn" && u.searchParams.get("point") === id && u.searchParams.get("level") === LEVEL);
await page.waitForSelector("[data-testid=grammar-pattern]");
ok(true, "/grammar/library?id= dialihkan ke Grammar Learning");
await page.goto(`${B}/grammar/library?level=1`);
await page.waitForURL((u) => u.pathname === "/grammar");
await page.waitForSelector("[data-testid=grammar-favorites]");
ok(await page.locator('a[href*="/grammar/library"]').count() === 0, "/grammar/library dialihkan ke hub, tidak ada tautan ke halaman lama");

// Teks merah
for (const path of [`/grammar?level=${LEVEL}`, `/grammar/learn?level=${LEVEL}`]) {
  await page.goto(`${B}${path}`);
  await page.waitForTimeout(1500);
  const red = await page.evaluate(() => [...document.querySelectorAll(".mcl-scope *")].filter((e) => {
    if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
    const m = getComputedStyle(e).color.match(/\d+/g).map(Number);
    return m[0] > 150 && m[1] < 90 && m[2] < 90 && !e.closest(".dk-btn,.mcl-tab-add");
  }).map((e) => e.textContent.trim().slice(0, 30)));
  ok(red.length === 0, `tidak ada teks merah di ${path} ${red.join("|")}`);
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
