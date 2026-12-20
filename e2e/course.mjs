// E2E dashboard Course (docs/43): menu Course membuka /course, 5 kartu bergambar, tautan ke Learning Center,
// toggle grid/daftar, menu Course tetap menyala di /practice. Butuh akun admin (lolos gerbang Student Portal).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#email", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL("**/student-portal");

await page.locator(".manabi-sidebar-rail a[href='/course']").click();
await page.waitForURL("**/course");
await page.waitForSelector("[data-testid=course-card-advanced]");
ok((await page.locator("[data-testid^=course-card-]").count()) === 5, "5 kartu program");
ok(await page.locator(".manabi-campus-banner--course h1").isVisible(), "banner Course tampil");
const arts = await page.locator(".manabi-course-card__art").evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundImage));
ok(arts.every((a) => a.includes("/course/")), "setiap kartu punya gambar program");
ok((await page.locator(".manabi-course-card h2 svg").count()) === 0, "judul program tanpa ikon dekoratif");
await page.click("[data-testid=course-view-list]");
ok(await page.locator("[data-testid=course-grid].is-list").isVisible(), "tampilan daftar");
await page.click("[data-testid=course-view-grid]");
await page.click("[data-testid=course-open-jft]");
await page.waitForURL(/\/practice\?level=4/);
ok((await page.locator(".manabi-sidebar-rail [aria-current=page]").innerText()).includes("Course"), "Learning Center tetap menyorot Course");
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
