// E2E Dashboard Smart Classroom (docs/69): Introduce to Japanese dari dashboard sampai riwayat, lalu semua kelas lain,
// tautan langsung ke isi kelas, tombol Back, dan lebar halaman. Butuh akun admin (atau STUDENT_PORTAL_GATE=false).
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
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

const INTRO = `${B}/course/introduce-to-japanese`;
await page.goto(`${B}/course`);
await page.click($("course-open-intro"));
await page.waitForSelector($("class-dashboard"));
ok((await page.locator("h1").allInnerTexts()).join() === "Smart Classroom", "satu judul: Smart Classroom");
ok((await page.getByText("your personal study assistant").count()) === 1, "tagline tampil tepat sekali");
ok((await page.locator(".mcl-tabs, [data-testid=class-roadmap]").count()) === 0, "tab dan roadmap tidak tampil di dashboard");
for (const x of ["participants", "chat", "materials", "assignments"]) ok(await page.locator($(`class-tool-${x}`)).isVisible(), `alat samping ${x} tetap ada`);
ok((await page.innerText($("dash-progress-pct"))) === "0%", "belum ada pertemuan selesai = 0%");
ok(await page.locator($("dash-history-empty")).isVisible(), "riwayat kosong ditulis apa adanya");
ok(!/%/.test(await page.innerText($("dash-average"))), "rata-rata kuis tidak dikarang");

await page.click($("dash-guide"));
await page.waitForFunction(() => document.querySelector("[data-testid=dash-guide-dialog] video")?.duration > 10);
const real = await page.evaluate(() => document.querySelector("[data-testid=dash-guide-dialog] video").duration);
const [m, s] = (await page.innerText(".cdb-time")).split(":").map(Number);
ok(Math.abs(m * 60 + s - real) <= 1, `video panduan berputar, durasi kartu benar (${real.toFixed(1)} detik)`);
await page.keyboard.press("Escape");

// Ruang Smart Classroom dari dashboard, papan berisi materi, lalu keluar kembali ke dashboard
await page.click($("virtual-class-enter"));
await page.waitForSelector($("smart-board"));
ok((await page.innerText($("smart-board"))).includes("あ"), "Smartboard berisi materi pertemuan");
await page.click($("virtual-class-exit"));
await page.waitForSelector($("class-dashboard"));
ok(true, "keluar dari ruang kembali ke dashboard");

// Tombol Latihan Interaktif: kerjakan kuis sampai selesai, nilai masuk dashboard
await page.click($("virtual-class-feature-practice"));
await page.waitForSelector($("quiz"));
while (await page.locator($("quiz-option")).count()) {
  await page.locator($("quiz-option")).first().click();
  await page.click($("quiz-next"));
}
await page.waitForSelector($("quiz-result"));
await page.click($("virtual-class-exit"));
await page.waitForSelector($("dash-history-item"));
ok(/%/.test(await page.innerText($("dash-average"))), "nilai kuis masuk rata-rata");
ok((await page.innerText($("dash-progress-pct"))) === "0%", "kuis saja belum menyelesaikan pertemuan");

// Isi kelas: tandai selesai, Back ke dashboard, progres naik dan pertemuan berikutnya disarankan
await page.click($("dash-open-class"));
await page.waitForSelector($("class-roadmap"));
await page.click($("mark-done"));
await page.click($("class-back"));
await page.waitForSelector($("class-dashboard"));
ok((await page.innerText($("dash-progress-pct"))) === "8%", "1 dari 12 pertemuan selesai = 8%");
ok(/2/.test(await page.innerText($("dash-meeting"))), "pertemuan berikutnya tampil");
await page.click($("class-back"));
await page.waitForURL(/\/course$/);
ok(true, "Back dari dashboard ke Course");

await page.goto(`${INTRO}?lesson=h2`);
await page.waitForSelector($("kana-shi"));
await page.click($("class-back"));
await page.waitForSelector($("class-dashboard"));
ok(true, "tautan langsung ke pertemuan membuka isi kelas, Back ke dashboard");
await page.click($("dash-analytics"));
await page.waitForURL(/\/analytics/);
ok(true, "Lihat Analitik");

const PATHS = ["/course/introduce-to-japanese", "/grammar/learn?level=1", "/vocabulary/learn?level=5", "/kanji/learn?module=1",
  "/practice/choukai/learning/class", "/practice/choukai/practice?level=1", "/practice/reading/class?level=1",
  ...["grammar", "vocabulary", "reading", "choukai", "kanji"].map((c) => `/course/jft/${c}`)];
for (const width of [1440, 390]) {
  await page.setViewportSize({ width, height: 900 });
  for (const path of PATHS) {
    await page.goto(`${B}${path}`);
    await page.waitForSelector($("dash-summary"));
    await page.waitForFunction(() => !document.querySelector(".cdb-skel"));
    const r = await page.evaluate(() => {
      const over = document.documentElement.scrollWidth - window.innerWidth;
      const red = [...document.querySelectorAll(".mcl-scope *")].filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.data.trim())).filter((n) => {
        const [a, b, c] = getComputedStyle(n).color.match(/\d+/g).map(Number);
        return a > 150 && b < 110 && c < 110;
      }).length;
      // .sr-only memang 1 px (hanya untuk pembaca layar), jadi bukan teks terpotong.
      const cut = [...document.querySelectorAll(".cdb *:not(.sr-only)")].filter((n) => n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0 && getComputedStyle(n).display !== "inline" && !/auto|scroll/.test(getComputedStyle(n).overflowX)).length;
      return { over, red, cut };
    });
    ok(r.over <= 0 && r.red === 0 && r.cut === 0, `${path} (${width}px) rapi, tanpa teks merah ${r.over > 0 || r.red || r.cut ? JSON.stringify(r) : ""}`);
  }
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
