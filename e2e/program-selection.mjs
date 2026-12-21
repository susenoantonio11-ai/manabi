// e2e Login Siswa / Daftar Siswa Baru + Pilih Program + enrollment (docs/57). Butuh backend + frontend lokal.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE ?? "http://localhost:3000";
const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const p = await ctx.newPage();

await p.goto(`${BASE}/login`);
check("tab Login Siswa aktif", (await p.getAttribute("[data-testid=tab-login]", "aria-current")) === "page");
check("field Email / ID Siswa", await p.isVisible("#identifier"));
check("panorama lama hilang", (await p.locator("[data-testid=login-pano]").count()) === 0);

await p.goto(`${BASE}/program`);
await p.waitForSelector("[data-testid=program-cards]");
check("katalog publik 5 program", (await p.locator(".pg-card").count()) === 5);
check("tanpa Paket Lengkap palsu", (await p.getByText("Paket Lengkap").count()) === 0);
await p.click("[data-testid=filter-pro]");
check("filter Khusus & Profesional", (await p.locator(".pg-card").count()) === 1);
await p.click("[data-testid=filter-all]");
await p.click("[data-testid=program-pick-kanji]");
await p.waitForURL("**/register?next=*");
check("tamu diarahkan ke Daftar", p.url().includes("pick%3Dkanji"));

const email = `e2e-${Date.now()}@example.com`;
await p.fill("#display_name", "Siswa E2E");
await p.fill("#email", email);
await p.fill("#password", "Password1234");
await p.click("[data-testid=auth-submit]");
await p.waitForSelector("[data-testid=program-step-data]");
check("kembali ke program yang dipilih", true);
await p.locator("fieldset").nth(0).locator("label", { hasText: "N4" }).click();
await p.locator("fieldset").nth(1).locator("label", { hasText: "N4" }).click();
await p.fill("#pg-password", "Portal123");
await p.fill("#pg-confirm", "Portal123");
await p.click("[data-testid=program-data-next]");
await p.waitForSelector("[data-testid=program-step-confirm]");
check("tombol konfirmasi terkunci sebelum dicentang", await p.isDisabled("[data-testid=program-confirm]"));
await p.check("[data-testid=program-agree]");
await p.click("[data-testid=program-confirm]");
await p.waitForSelector("[data-testid=program-step-done]");
const sid = await p.locator("[data-testid=program-new-sid] strong").innerText();
check("Student ID terbit", /^MNB-\d{2}-\d{5}$/.test(sid), sid);
check("fitur belajar terbuka", (await p.evaluate(() => fetch("/api/v1/grammar").then((r) => r.status))) === 200);

await ctx.clearCookies();
await p.goto(`${BASE}/login`);
await p.fill("#identifier", sid.toLowerCase());
await p.fill("#password", "Portal123");
await p.click("[data-testid=auth-submit]");
await p.waitForSelector("[data-testid=portal-welcome]");
check("login dengan ID Siswa", true);

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} lulus`);
process.exit(failed ? 1 : 0);
