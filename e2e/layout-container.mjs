// E2E satu container (docs/63): isi, judul, dan header sejajar kiri dan kanan di semua halaman utama, tanpa geser samping.
// Setiap halaman juga dibuka lewat perpindahan dari /course, karena Next menyimpan halaman lama tersembunyi di DOM.
// Butuh akun admin. BASE_URL, E2E_EMAIL, E2E_PASSWORD opsional.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const PATHS = ["/course", "/kanji", "/grammar", "/practice/choukai", "/practice/reading", "/vocabulary", "/vocabulary/learn", "/library/kanji/日",
  "/course/jft", "/course/jlpt", "/course/introduce-to-japanese", "/course/introduce-to-japanese/class", "/course/add-material", "/program", "/exam",
  "/exam/jlpt", "/exam?tab=list", "/exam?tab=mock", "/exam?tab=results", "/exam?tab=settings", "/planner", "/analytics", "/tutor", "/cards", "/cards/study", "/settings", "/media", "/resources/question-bank",
  "/resources/content-studio"];

const browser = await chromium.launch();
let failed = 0;
await Promise.all([1728, 1440, 768, 390].map(async (width) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${B}/login`);
  await page.fill("#identifier", EMAIL);
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname !== "/login");
  for (const path of PATHS) {
    for (const via of ["langsung", "dari /course"]) {
      if (via === "langsung") await page.goto(`${B}${path}`);
      else {
        if (path === "/course") continue;
        await page.goto(`${B}/course`);
        await page.waitForSelector(".manabi-course");
        await page.evaluate((p) => window.next.router.push(p), path);
        await page.waitForURL((u) => decodeURI(u.pathname + u.search) === path);
      }
      await page.waitForFunction(() => (document.querySelector("main")?.innerText.trim().length ?? 0) > 40);
      const m = await page.evaluate(() => {
        const inner = (el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return [r.left + parseFloat(s.paddingLeft), r.right - parseFloat(s.paddingRight)];
        };
        // Pembungkus isi halaman yang sedang tampil (halaman lama yang tersembunyi lebarnya 0)
        const page = [...document.querySelectorAll("main.manabi-main .mnb-page-enter")]
          .map((el) => el.getBoundingClientRect()).find((r) => r.width > 0);
        const doc = document.documentElement;
        const banner = document.querySelector(".mnb-scene");
        return { header: inner(document.querySelector(".lp-header-row")), main: page && [page.left, page.right],
          banner: banner && inner(banner), overflow: doc.scrollWidth - doc.clientWidth };
      });
      const same = (a, b) => Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1;
      const pass = m.main && same(m.header, m.main) && (!m.banner || same(m.header, m.banner)) && m.overflow <= 0;
      if (!pass) failed++;
      console.log(pass ? "✓" : "✗", width, path, via, pass ? "" : JSON.stringify(m));
    }
  }
  await ctx.close();
}));
await browser.close();
if (failed) throw new Error(`${failed} pemeriksaan gagal`);
