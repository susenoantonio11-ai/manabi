// E2E Smart Exam Room (docs/72): dashboard, Quick Exam, empat jenis ujian, hasil, tamu, redirect halaman lama, container.
// Butuh akun admin lokal dan AI_PROVIDER=mock. BASE_URL, E2E_EMAIL, E2E_PASSWORD, OUT opsional.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) failed++; };
const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
const shot = async (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const api = async (m, p, data) => {
  const r = await page.request[m](`${B}/api/v1${p}`, data ? { data } : undefined);
  if (!r.ok()) throw new Error(`${m} ${p}: ${r.status()} ${await r.text()}`);
  return r.json();
};

// Tamu boleh melihat halaman, mulai ujian mengarah ke login
await page.goto(`${B}/exam`);
await page.getByTestId("exam-hero").waitFor();
ok(new URL(page.url()).pathname === "/exam", "tamu bisa membuka /exam");
ok((await page.getByTestId("exam-hero").locator("img").evaluate((i) => i.decode().then(() => i.naturalWidth))) > 0, "gambar kartu termuat");
await page.getByTestId("quick-start").click();
await page.waitForURL(/\/login/);
ok(true, "tamu yang memulai ujian diarahkan ke login");

await api("post", "/auth/login", { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" });

// Soal N2 berkunci agar simulasi bisa dimulai
const folder = await api("post", "/media/folders", { name: `N2 E2E ${Date.now()}`, jlpt_level: 2 });
for (const category of ["kanji", "vocabulary", "grammar", "reading"])
  for (let i = 0; i < 3; i++)
    await api("post", "/questions", { category, stem_ja: `問題${category}${i}（　　）です。`, options: [1, 2, 3, 4].map((j) => ({ text_ja: `選択${i}-${j}` })), correct_position: 1, difficulty: 3, folder_id: folder.id });

// Halaman lama sudah tidak ada
for (const [from, level] of [["/mock-exam", null], ["/mock-exam?level=2", "2"]]) {
  await page.goto(`${B}${from}`);
  const u = new URL(page.url());
  ok(u.pathname === "/exam/jlpt" && u.searchParams.get("level") === level, `${from} dialihkan ke ${u.pathname}${u.search}`);
}

// Tata letak: bagian kanan sejajar, isi tidak sampai tepi, tanpa teks merah
await page.goto(`${B}/exam`);
await page.getByTestId("exam-progress").waitFor();
await page.waitForTimeout(1000);
const box = (id) => page.getByTestId(id).boundingBox();
const [hero, quick, prog, main] = [await box("exam-hero"), await box("quick-exam"), await box("exam-progress"), await box("exam-room")];
ok(Math.abs(hero.y - quick.y) < 1 && Math.abs(quick.y - prog.y) < 1, "kartu atas mulai pada garis yang sama");
ok(Math.abs(hero.height - quick.height) < 2, `tinggi kartu gambar = Quick Exam (${Math.round(hero.height)}/${Math.round(quick.height)})`);
ok(main.x >= 24 && Math.abs(prog.x + prog.width - (main.x + main.width)) < 1, "kiri dan kanan berjarak dari tepi layar");
const red = await page.evaluate(() => [...document.querySelectorAll("[data-testid=exam-room] *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).filter((e) => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(Number); return r > 150 && g < 90 && b < 90; }).map((e) => e.textContent));
ok(!red.length, `tanpa teks merah ${red.join(" | ")}`);
await shot("dashboard-1440");

// Quick Exam: simulasi JLPT N2 sampai hasil
await page.selectOption("#quick-type", "jlpt");
await page.selectOption("#quick-level", "2");
await page.waitForFunction(() => !document.querySelector("[data-testid=quick-start]")?.disabled);
await page.getByTestId("quick-start").click();
await page.waitForURL(/\/mock-exam\/session\//);
await page.getByTestId("section-timer").waitFor();
ok(true, "Quick Exam membuka ruang ujian dengan timer");
const sid = new URL(page.url()).pathname.split("/").pop();
await page.goto(`${B}/exam`);
await page.waitForFunction(() => Number(document.querySelector("[data-testid=progress-in_progress]")?.textContent.match(/\d+/)?.[0]) >= 1).catch(() => {});
ok(/[1-9]/.test(await page.getByTestId("exam-progress").innerText()), "ujian berjalan terhitung di Exam Progress");
await page.goto(`${B}/mock-exam/session/${sid}`);
await page.getByRole("button", { name: /Selesaikan ujian/ }).first().click();
await page.getByRole("dialog").getByRole("button", { name: /Selesaikan ujian/ }).click();
await page.getByTestId("verdict").waitFor();
await page.goto(`${B}/exam`);
await page.getByTestId("last-result").getByText("N2").first().waitFor();
ok(true, "Last Result menampilkan simulasi N2 yang baru selesai");
await shot("dashboard-selesai-1440");

// Class Exam: kunci tersembunyi sampai dikumpulkan
await page.goto(`${B}/exam?tab=mock&type=class&category=grammar&level=2`);
await page.waitForFunction(() => !document.querySelector("[data-testid=setup-start]")?.disabled);
await page.getByTestId("setup-start").click();
await page.waitForURL(/\/practice\/session\//);
await page.locator("ol li button").first().click();
await page.waitForTimeout(600);
ok(!(await page.locator("[aria-label='Benar'], [aria-label='Salah']").count()), "Class Exam tidak membocorkan kunci");

// Quiz dan latihan cepat
await page.goto(`${B}/exam?tab=mock&type=quiz`);
for (const m of ["review", "random", "bookmark"]) ok(await page.getByTestId(`exam-quick-${m}`).isVisible().catch(() => false) || (await page.getByTestId(`exam-quick-${m}`).waitFor().then(() => true)), `Quiz: tautan ${m}`);
await page.waitForFunction(() => !document.querySelector("[data-testid=setup-start]")?.disabled);
await page.getByTestId("setup-start").click();
await page.waitForURL(/\/practice\/session\//);
ok(true, "Quiz dimulai");

// JFT: jalan bila ada materi JFT, kalau tidak ada pesan jujur
await page.goto(`${B}/exam?tab=mock&type=jft`);
await page.getByTestId("jft-empty").or(page.locator("[data-testid=setup-start]:not([disabled])")).first().waitFor();
ok(true, "Simulasi JFT: siap atau keadaan kosong yang jujur");

await page.goto(`${B}/exam?tab=results`);
await page.getByTestId("result-row").first().waitFor();
await shot("results-1440");
await page.goto(`${B}/exam?tab=list`);
await page.getByTestId("exam-row-n2").waitFor();

for (const w of [1728, 1280, 1024, 768, 390])
  for (const q of ["", "?tab=list", "?tab=mock", "?tab=results", "?tab=settings"]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${B}/exam${q}`);
    await page.locator(".exr-card").first().waitFor();
    await page.waitForTimeout(300);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(over <= 0, `${w}px ${q || "dashboard"} tanpa geser samping`);
    if (!q || w === 390) await page.waitForTimeout(700), await shot(`${q.slice(5) || "dashboard"}-${w}`);
  }
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
console.log(failed ? `${failed} GAGAL` : "SEMUA OK");
process.exit(failed ? 1 : 0);
