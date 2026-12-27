// E2E docs/103: suara penjelasan video Sensei dalam bahasa pilihan siswa. Backend lokal dengan AI_PROVIDER=mock dan mesin suara
// (TTS_URL + TTS_MULTI_URL). VIDEO_KEY=grammar:<id> yang punya video tayang berbahasa Indonesia, minimal 20 detik.
// SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { choose, chosen, openMenu, closeMenu } from "./player-menu.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, VIDEO_KEY, LEVEL = "1" } = process.env;
if (!VIDEO_KEY) throw new Error("VIDEO_KEY wajib diisi");
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
await Promise.all([["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]].map(async ([name, viewport]) => {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: name !== "1440" })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.getItem("manabi.locale") ?? localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const open = async () => {
    await page.goto(`${B}/grammar/learn?level=${LEVEL}&point=${VIDEO_KEY.split(":")[1]}&view=class`);
    await page.click("[data-testid=virtual-class-enter]");
    await page.click("[data-testid=virtual-tab-explain]");
    await page.waitForSelector("[data-testid=explainer-video-player]");
  };
  const now = () => page.evaluate(() => {
    const v = document.querySelector("[data-testid=explainer-video]");
    const a = document.querySelector("[data-testid=explainer-dub]");
    return { v: v.currentTime, playing: !v.paused, muted: v.muted, a: a?.currentTime ?? null, sound: !!a && !a.paused && !a.muted, rate: a?.playbackRate };
  });
  const together = (s) => s.playing && s.sound && s.muted && Math.abs(s.a - s.v) < 0.4;
  await open();
  const pick = (id) => choose(page, "voice", `dub-lang-${id}`);
  const picked = (id) => chosen(page, "voice", `dub-lang-${id}`);
  ok((await picked("original")) && !(await now()).muted, `${name}: awalnya suara asli Sensei`);
  await openMenu(page, "voice");
  ok((await page.locator("[data-testid=dub-lang-th]").isDisabled()) && !(await page.locator("[data-testid=dub-lang-id]").count()), `${name}: bahasa tanpa suara tidak bisa dipilih`);
  await closeMenu(page);
  await page.click("[data-testid=explainer-start]");
  await pick("vi");
  await page.waitForSelector("[data-testid=dub-status]");
  if (await page.locator("[data-testid=dub-status][data-state=making]").count()) ok(!(await now()).muted, `${name}: suara asli tetap terdengar selama suara Vietnam dibuat`);
  await page.waitForSelector("[data-testid=dub-status][data-state=ready]", { timeout: 180000 });
  await page.waitForTimeout(1500);
  if (!(await now()).playing) await page.click("[data-testid=explainer-play]"); // videonya selesai lebih dulu
  await page.waitForTimeout(1000);
  ok(together(await now()), `${name}: suara Vietnam berjalan bersama video, suara asli dibisukan`);
  const track = await page.locator("[data-testid=explainer-track]").boundingBox();
  await page.mouse.click(track.x + track.width * 0.2, track.y + track.height / 2);
  await page.waitForTimeout(1200);
  const s = await now();
  ok(together(s) && s.v > 5, `${name}: lompat ke detik lain tetap sama waktunya`);
  await choose(page, "speed", "explainer-speed-1.2");
  await page.waitForTimeout(1500);
  ok(together(await now()) && (await now()).rate === 1.2, `${name}: kecepatan ikut berubah`);
  await page.click("[data-testid=explainer-play]");
  await page.waitForTimeout(300);
  ok(!(await now()).playing && !(await now()).sound, `${name}: jeda menghentikan keduanya`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: tidak ada geser samping`);
  await page.locator(".exp-screen").evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dub-${name}.png` });
  await pick("original");
  ok(!(await now()).muted && (await now()).a === null, `${name}: kembali ke suara asli`);
  await pick("vi");
  await open();
  ok(await picked("vi"), `${name}: pilihan suara diingat`);
}));
ok(!errors.length, `tidak ada error halaman ${errors.join(" | ")}`);
await browser.close();
