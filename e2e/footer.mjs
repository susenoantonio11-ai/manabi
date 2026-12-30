// E2E bagian bawah halaman yang ramping (docs/213): tinggi, isi, tanpa pilihan bahasa (bahasa dari header), tidak tertutup chat Sensei, tanpa geser samping. Tanpa akun.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT_DIR;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const MAX = { 1440: 300, 1380: 300, 1280: 300, 1120: 330, 1024: 350, 834: 390, 390: 630, 360: 650 };
const END = 34; // baris hak cipta setinggi tulisannya saja (docs/215)

const browser = await chromium.launch();
await Promise.all(Object.keys(MAX).map(Number).map(async (width) => {
  const p = await (await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  await p.addInitScript(() => localStorage.getItem("manabi.locale") || localStorage.setItem("manabi.locale", "id"));
  if (!process.env.LIVE) await p.route("**/api/v1/**", (r) => r.fulfill({ status: 401, json: { detail: "-" } }));
  for (const path of ["/", "/grammar", "/login"]) {
    await p.goto(B + path);
    const foot = p.locator("[data-testid=lp-footer]:visible");
    await foot.waitFor();
    await p.locator(".snf-open:visible").first().waitFor({ timeout: path === "/login" ? 1500 : 15000 }).catch((e) => { if (path !== "/login") throw e; });
    for (const locale of ["en", "ja", "id"]) {
      // Bahasa hanya dari header (komputer) atau panel menu (ponsel), pilihan di bagian bawah dihapus (docs/214)
      if (width > 820) {
        await p.locator("[data-testid=lp-lang]:visible").click();
        await p.locator(`[data-testid=lp-lang-${locale}]:visible`).click();
      } else {
        await p.locator(".lp-menu-btn:visible").click();
        await p.locator(`[data-testid=lp-panel-lang-${locale}]:visible`).click();
        await p.locator(".lp-menu-btn:visible").click();
      }
      await p.waitForFunction((l) => document.documentElement.lang === l, locale);
      await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(250);
      const n = `${width} ${path} ${locale}`;
      const m = await foot.evaluate((f) => {
        const s = [...document.querySelectorAll(".snf-open")].map((e) => e.getBoundingClientRect()).find((r) => r.width);
        const items = [...f.querySelectorAll("a, .hm-footer-links span, .hm-footer-end span")].map((e) => e.getBoundingClientRect());
        return {
          high: Math.round(f.getBoundingClientRect().height),
          wide: document.documentElement.scrollWidth - innerWidth,
          picker: f.querySelectorAll("select").length,
          end: Math.round(f.querySelector(".hm-footer-end").getBoundingClientRect().height),
          links: f.querySelectorAll(".hm-footer-links a").length,
          rows: Math.min(...[...f.querySelectorAll(".hm-footer-links a")].map((e) => e.getBoundingClientRect().height)),
          covered: s ? items.filter((r) => r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom).length : 0,
        };
      });
      if (OUT && locale === "id" && path === "/") await p.screenshot({ path: `${OUT}/footer-${width}.png` });
      ok(m.high <= MAX[width] && m.wide <= 0 && m.links >= 14 && m.picker === 0 && m.end <= END && m.covered === 0 && m.rows >= (width < 820 ? 32 : 26), `${n}: ramping, utuh, tidak tertutup ${JSON.stringify(m)}`);
    }
  }
}));
await browser.close();
