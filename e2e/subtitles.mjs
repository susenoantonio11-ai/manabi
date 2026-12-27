// E2E docs/102: subtitle video Sensei dalam bahasa pilihan siswa, di komputer dan ponsel. Backend lokal dengan AI_PROVIDER=mock.
// VIDEO_KEY=grammar:<id> yang punya video tayang, kalimat ketiganya contoh berbahasa Jepang. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { choose, chosen, openMenu } from "./player-menu.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, VIDEO_KEY, LEVEL = "1" } = process.env;
if (!VIDEO_KEY) throw new Error("VIDEO_KEY wajib diisi");
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
await Promise.all([["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }], ["844-landscape", { width: 844, height: 390 }]].map(async ([name, viewport]) => {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: name !== "1440" })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.getItem("manabi.locale") ?? localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const video = (await (await page.request.get(`${B}/api/v1/study/explainers/videos?key=${VIDEO_KEY}`)).json())[0];
  const said = video.captions.filter((c) => !c.note);
  const open = async () => {
    await page.goto(`${B}/grammar/learn?level=${LEVEL}&point=${VIDEO_KEY.split(":")[1]}&view=class`);
    await page.click("[data-testid=virtual-class-enter]");
    await page.click("[data-testid=virtual-tab-explain]");
    await page.waitForSelector("[data-testid=explainer-video-player]");
  };
  await open();
  const cap = page.locator("[data-testid=explainer-caption]");
  const pick = (id) => choose(page, "subtitle", `subtitle-lang-${id}`);
  const picked = (id) => chosen(page, "subtitle", `subtitle-lang-${id}`);
  ok((await picked("off")) && !(await cap.count()), `${name}: subtitle awalnya mati, pilihannya terlihat`);
  await pick("spoken");
  ok((await cap.innerText()).includes(said[0].text), `${name}: sesuai ucapan Sensei`);
  await pick("km");
  await page.waitForSelector("[data-testid=subtitle-status][data-state=ready]");
  ok((await cap.innerText()).includes("Khmer") && (await cap.getAttribute("lang")) === "km", `${name}: subtitle Khmer`);
  await page.click("[data-testid=explainer-start]");
  // Contoh Jepang tetap terbaca di atas artinya
  await page.waitForFunction((s) => Number(document.querySelector("[data-testid=explainer-video-player]").dataset.time) > s, said[2].start + 0.3, { timeout: 30000 });
  ok((await cap.locator(".exp-cc-ja").count()) === 1 && (await cap.innerText()).includes("Khmer"), `${name}: subtitle berganti mengikuti ucapan, contoh Jepang tetap tampil`);
  await pick("vi");
  await page.waitForSelector("[data-testid=subtitle-status][data-state=ready]");
  ok((await cap.innerText()).includes("Vietnamese"), `${name}: bahasa diganti saat video berjalan`);
  await page.locator(".exp-screen").evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(500);
  const box = await cap.boundingBox();
  ok(name === "1440" || (box.y >= 0 && box.y + box.height <= viewport.height), `${name}: subtitle terlihat selama papan ditonton`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: tidak ada geser samping`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/subtitle-${name}.png` });
  await open();
  ok(await picked("vi"), `${name}: pilihan bahasa diingat`);
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await openMenu(page, "subtitle");
  ok((await page.locator("[data-testid=explainer-menu]").evaluate((e) => getComputedStyle(e).color)) === "rgb(17, 17, 17)", `${name}: tulisan tetap hitam di mode gelap`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/subtitle-${name}-bawah.png` });
}));
ok(!errors.length, `tidak ada error halaman ${errors.join(" | ")}`);
await browser.close();
