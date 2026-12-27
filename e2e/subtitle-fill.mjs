// E2E docs/152: subtitle 12 bahasa dilengkapi untuk semua pembahasan yang tayang, dan daftar bahasanya langsung terbuka di pemutar.
// Backend lokal AI_PROVIDER=mock STUDENT_PORTAL_GATE=false. KEY = keluaran e2e/subtitle-fill-seed.py. DRAIN = perintah yang menyelesaikan sisanya.
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { KEY, DRAIN, SHOTS } = process.env;
if (!KEY || !DRAIN) throw new Error("KEY dan DRAIN wajib diisi");
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const id = (x) => `[data-testid=${x}]`;
const clip = readFileSync(new URL("./fixtures/sensei.webm", import.meta.url));
const browser = await chromium.launch();
const errors = [];
const enter = async (width, height) => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: width < 800 });
  await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("**/study/explainers/videos/*/file", (r) => r.fulfill({ contentType: "video/webm", body: clip }));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  return page;
};
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const desk = async (page) => {
  await page.goto(`${B}/course/add-material?section=explainer`);
  await page.waitForSelector(id("subtitle-fill-langs"));
  await page.locator(id("subtitle-fill")).scrollIntoViewIfNeeded();
};
const shot = (page, name) => SHOTS && page.locator(id("subtitle-fill")).screenshot({ path: `${SHOTS}/${name}.png` });

const [page, phone] = await Promise.all([enter(1440, 900), enter(360, 800)]);
await Promise.all([desk(page), desk(phone)]);
const box = page.locator(id("subtitle-fill"));
ok((await page.locator(`${id("subtitle-fill-langs")} li`).count()) === 12, "12 bahasa dihitung");
ok((await page.locator(`${id("subtitle-fill-gaps")} li`).count()) === 2 && (await box.innerText()).includes("2 dari 2"), "pembahasan yang belum lengkap disebut satu per satu");
ok((await page.locator(id("subtitle-fill-state")).innerText()).includes("permintaan AI") && (await box.getAttribute("data-on")) === "false", "perkiraan permintaan AI terlihat sebelum dinyalakan");
await shot(page, "1-sebelum");
await shot(phone, "1-sebelum-360");
ok(await wide(phone), "360: panel tanpa geser samping");
await page.click(id("subtitle-fill-on"));
await page.waitForSelector(`${id("subtitle-fill")}[data-on=true]`);
await shot(page, "2-berjalan");
execSync(DRAIN, { stdio: "inherit" });
await page.waitForSelector(`${id("subtitle-fill")}[data-gaps="0"]`);
ok((await page.locator(`${id("subtitle-fill-langs")} li.is-full`).count()) === 12, "semua bahasa lengkap, halamannya memperbarui sendiri");
await shot(page, "3-lengkap");

await Promise.all([["1440", page], ["360", phone]].map(async ([name, p]) => {
  await p.goto(`${B}/grammar/learn?level=1&point=${KEY.split(":")[1]}&view=class&tab=explain`);
  await p.waitForSelector(id("explainer-video-player"));
  await p.click(id("explainer-cc"));
  ok((await p.locator("[data-testid^=subtitle-lang-]").count()) === 14, `${name}: tombol subtitle langsung memperlihatkan 12 bahasa`);
  ok(await p.locator(id("explainer-menu")).evaluate((e) => e.scrollHeight <= e.clientHeight + 1), `${name}: semua bahasa terlihat tanpa digulung`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/4-pemutar-${name}.png` });
  const asked = p.waitForResponse((r) => r.url().includes("/subtitles") && r.request().postDataJSON()?.lang === "my");
  await p.click(id("subtitle-lang-my"));
  ok((await (await asked).json()).state === "ready", `${name}: Myanmar langsung siap, siswa tidak menunggu`);
  await p.keyboard.press("Escape");
  await p.waitForSelector(`${id("subtitle-status")}[data-state=ready]`);
  ok((await p.locator(id("explainer-caption")).innerText()).includes("MOCK"), `${name}: subtitle Myanmar tampil`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/5-myanmar-${name}.png` });
  await p.click(id("explainer-cc"));
  ok(!(await p.locator(id("explainer-caption")).count()) && !(await p.locator(id("explainer-menu")).count()), `${name}: ditekan lagi, subtitle mati`);
  ok(await wide(p), `${name}: tanpa geser samping`);
}));
ok(!errors.length, `tidak ada error halaman ${errors.join(" | ")}`);
await browser.close();
