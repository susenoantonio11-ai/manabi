// E2E halaman daftar Question Bank dihapus (docs/179): alamat lama dialihkan, tidak ada tautan tersisa ke sana, laporan soal dari siswa
// terbaca dan bisa ditutup di Tambah Materi > Semua materi, dan halaman satu soal tetap terbuka.
// Butuh scripts.e2e_my_learning lalu scripts.e2e_control_room. Menutup satu laporan uji. BASE_URL, SHOTS_DIR opsional.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const login = await ctx.request.post(`${B}/api/v1/auth/login`, { data: { email: "rk-official@example.com", password: "DemoPass123!" } });
ok(login.ok(), "akun official masuk");
const page = await ctx.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const id = (x) => page.getByTestId(x);
const old = () => page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => new URL(a.href).pathname).filter((p) => /^\/resources\/question-bank(\/questions\/new)?$/.test(p)).length);

await page.goto(`${B}/resources/question-bank/questions/new`);
await page.waitForURL(/\/course\/add-material\?section=quiz/);
ok(true, "alamat soal baru dialihkan ke Soal dan kuis");
await page.goto(`${B}/resources/question-bank`);
await page.waitForURL(/\/course\/add-material\?section=all/);
ok(true, "alamat daftar dialihkan ke Semua materi");

const rows = id("question-reports").locator("li");
await rows.first().waitFor();
const total = await rows.count();
for (const w of [1440, 768, 390, 360]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(300);
  ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${w}px tanpa geser samping`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/semua-materi-${w}.png` });
}
await page.setViewportSize({ width: 1440, height: 900 });

const link = await rows.first().locator("a").getAttribute("href");
await rows.first().getByTestId("report-resolve").click();
await page.waitForFunction((n) => document.querySelectorAll("[data-testid=question-reports] li").length === n - 1, total);
ok(true, "laporan bisa ditandai selesai");
ok((await page.request.get(`${B}/api/v1/question-bank/reports`).then((r) => r.json())).length === total - 1, "laporan tertutup di server");

for (const path of ["/", "/ruang-kendali", "/course/add-material?section=all", "/course/add-material?section=quiz", "/exam/study", "/import", link, `${link}/edit`]) {
  await page.goto(`${B}${path}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  if (path === "/") {
    await id("lp-profile").click();
    await page.locator("a[href='/course/add-material']").first().waitFor();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/menu-profil.png` });
  }
  ok((await old()) === 0, `tanpa tautan lama di ${path.replace(/[0-9a-f-]{36}/, "[id]")}`);
  if (path === link) {
    await page.getByLabel("Breadcrumb").getByRole("link", { name: "Tambah Materi" }).waitFor();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/satu-soal.png` });
    ok(new URL(page.url()).pathname === link, "halaman satu soal tetap terbuka");
  }
}
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
