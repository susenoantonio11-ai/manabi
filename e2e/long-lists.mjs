// E2E docs/141: daftar yang terus bertambah tetap setinggi beberapa baris dan digulir naik turun di dalamnya, di komputer dan ponsel.
// Data panjang ditiru di browser, jadi database tidak berubah. Akun demo harus admin. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const N = 60;
const video = (n, status) => ({ id: uid(n), key: `grammar:${uid(1000 + n)}`, kind: "grammar", title: `～ことができる ${n}`, level: n % 2 ? "N4" : "N3", lang: "id", status, progress: 0, maker: null, fixed: 0, repair: false, created_at: "2026-12-24T01:00:00Z" });
const videos = [...Array.from({ length: N }, (_, i) => video(i + 1, "approved")), ...Array.from({ length: 20 }, (_, i) => video(i + 201, "review"))];
const browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
const errors = [];
const context = await browser.newContext({ locale: "id-ID", deviceScaleFactor: 2 });
await context.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const first = await context.newPage();
await first.goto(`${B}/login`);
await first.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await first.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await first.click("[data-testid=auth-submit]");
await first.waitForURL((u) => !u.pathname.startsWith("/login"));

async function run(width, height) {
  const page = await context.newPage();
  await page.setViewportSize({ width, height });
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(`${width} ${e}`));
  await page.route(/\/api\/v1\/admin\/explainer-videos(\?|$)/, (r) => r.fulfill({ json: videos }));
  const at = (id) => page.locator(`[data-testid=${id}]`);
  /** Tingginya terbatas, isinya bisa digulir sampai baris terakhir, dan halaman tidak bergeser ke samping. */
  const check = async (box, name) => {
    await box.waitFor();
    const m = await box.evaluate((e) => {
      const last = e.lastElementChild;
      e.scrollTop = 0;
      const h = e.clientHeight, all = e.scrollHeight;
      e.scrollTop = all;
      const down = e.scrollTop, seen = last.getBoundingClientRect().bottom <= e.getBoundingClientRect().bottom + 2;
      e.scrollTop = 0;
      return { h, all, down, seen, side: document.documentElement.scrollWidth - innerWidth, cut: e.scrollWidth - e.clientWidth };
    });
    ok(m.h <= Math.min(480, height * 0.7) && m.all > m.h && m.down > 0 && m.seen, `${width} ${name}: tinggi ${m.h}px, isi ${m.all}px, bisa digulir`);
    ok(m.side <= 1 && m.cut <= 1, `${width} ${name}: tanpa geser samping`);
    if (SHOTS) {
      await box.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 180));
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${SHOTS}/daftar-${name.replace(/\W+/g, "-")}-${width}.png` });
    }
  };

  await page.goto(`${B}/course/add-material?section=explainer`);
  await check(at("exv-work"), "perlu dilanjutkan");
  const live = at("exv-folders");
  await live.waitFor();
  const before = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.locator('[data-testid=exv-folder][data-path="N3"]').click();
  await page.locator('[data-testid=exv-folder][data-path="N3/grammar"]').click();
  await check(live, "sudah tayang");
  const grown = (await page.evaluate(() => document.documentElement.scrollHeight)) - before;
  ok(grown < 260, `${width}: membuka folder berisi ${N / 2} video tidak memanjangkan halaman (${grown}px)`);
  // Roda tetikus di atas daftar menggulir daftarnya
  await live.scrollIntoViewIfNeeded();
  await live.hover();
  await page.mouse.wheel(0, 300);
  await page.waitForFunction(() => document.querySelector("[data-testid=exv-folders]").scrollTop > 100);
  ok(true, `${width}: digulir dengan roda tetikus`);

  await page.goto(`${B}/course/introduce-to-japanese/class`);
  await check(page.locator("[data-testid=dash-lessons] ol"), "pertemuan Introduce to Japanese");
  await page.goto(`${B}/vocabulary/learn?level=1`);
  await check(at("vocabulary-sets").locator(".dk-rec-grid"), "set kosakata");
  await page.goto(`${B}/kanji/learn`);
  await page.locator("[data-testid=kanji-modules] [data-testid=kanji-module-card]").first().waitFor();
  const levels = page.locator("[data-testid=kanji-center] button", { hasText: /^N1$/ });
  if (await levels.count()) await levels.first().click();
  await check(page.locator(".kj-modules"), "modul kanji");
  await page.close();
}
await Promise.all([run(1440, 900), run(360, 780)]);
ok(!errors.length, `tanpa galat halaman ${errors.join(" | ")}`);
await browser.close();
