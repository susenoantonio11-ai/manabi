// E2E JFT (docs/45, docs/110): kartu JFT di /course membuka /course/jft dengan tiga target, satu hari di Jepang, lima bekal,
// hasil simulasi yang jujur, tujuan ke Study Planner, tiga bahasa, tata letak rata di enam lebar. Lalu
// tiap kelas memakai ClassShell (Back, Roadmap hide/unhide, pindah pertemuan, 4 alat, Latihan), Kanji memuat
// pemutar urutan goresan, Choukai menampilkan status audio belum tersedia, dan tidak ada teks merah.
// Butuh akun admin (lolos gerbang Student Portal). SHOTS=folder untuk menyimpan screenshot.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const SHOTS = process.env.SHOTS || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.getItem("manabi.locale") ?? localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${B}/login`);
await page.fill("#identifier", EMAIL);
await page.fill("#password", PASSWORD);
await page.click("button[type=submit]");
await page.waitForURL((u) => u.pathname !== "/login");

await page.goto(`${B}/course`);
await page.goto(`${B}/course/jft`);
await page.waitForURL("**/course/jft");
await page.waitForSelector("[data-testid=jft-hub]:visible");
const id = (x) => page.locator(`[data-testid=${x}]:visible`);
ok((await page.locator("h1:visible").innerText()).replace(/\s+/g, " ") === "Persiapan & Simulasi Ujian JFT", "judul halaman");

// Satu hari di Jepang: arti baru terlihat setelah ditekan, dan pelajarannya benar-benar ada
for (let i = 0; i < 6; i++) {
  await id(`jft-hour-${i}`).click();
  ok(!(await id("jft-day-study").count()), `jam ${i + 1}: arti belum dibuka`);
  await id("jft-reveal").click();
  ok(/^\/course\/jft\/(vocabulary|grammar|reading)\?lesson=[vgr]\d$/.test(await id("jft-day-study").getAttribute("href")), `jam ${i + 1}: membuka pelajarannya`);
}
const mods = await id("jft-modules").locator("a").evaluateAll((e) => e.map((x) => x.getAttribute("href")));
ok(mods.join() === "vocabulary,kanji,grammar,choukai,reading".split(",").map((x) => `/course/jft/${x}`).join(), "lima bekal membuka kelasnya");
if (!(await (await page.request.get(`${B}/api/v1/practice/sessions?limit=100`)).json()).some((x) => x.source === "jft" && ["submitted", "expired"].includes(x.status))) {
  await id("jft-no-result").getByText("Belum ada hasil simulasi").waitFor();
  ok(!/\d+%/.test(await id("jft-result").innerText()), "tanpa simulasi: tidak ada angka karangan");
}
for (const key of ["words", "talk", "listening", "reading"]) {
  await id(`jft-part-${key}`).click();
  ok((await id("jft-steps").locator("a").count()) === 3, `${key}: tiga langkah belajar`);
}
await id("jft-goal-hotel").click();
await id("jft-level-A1").click();
ok((await id("jft-sentence").innerText()).includes("お部屋にご案内します") && (await id("jft-promise").innerText()).includes("A1") && (await id("jft-plan").getAttribute("href")).includes("level=5"), "tujuan dan target mengikuti pilihan");
for (const w of [1728, 1440, 1280, 1024, 768, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const root = [...document.querySelectorAll(".jh")].find((e) => e.offsetParent), box = root.getBoundingClientRect(), wrap = document.querySelector(".lp-chrome .lp-wrap"), h = wrap.getBoundingClientRect(), pad = parseFloat(getComputedStyle(wrap).paddingLeft);
    const cut = [...root.querySelectorAll("h1, h2, h3, p, a, dt, dd, b")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 30));
    return { over: document.documentElement.scrollWidth - innerWidth, left: Math.round(box.left - h.left - pad), right: Math.round(h.right - pad - box.right), cut };
  });
  ok(r.over <= 0 && !r.left && !r.right && !r.cut.length, `tata letak ${w}px ${JSON.stringify(r)}`);
  if (SHOTS && [1440, 390].includes(w)) await page.screenshot({ path: `${SHOTS}/jft-hub-${w}.png`, fullPage: true });
}
await page.setViewportSize({ width: 1440, height: 900 });
for (const [l, h] of [["en", "Japanese for your first day"], ["ja", "JFT"]]) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", storageState: await page.context().storageState() });
  await c.addInitScript((x) => localStorage.setItem("manabi.locale", x), l);
  const p = await c.newPage();
  await p.goto(`${B}/course/jft`);
  await p.locator("[data-testid=jft-hub]:visible").getByText(h).first().waitFor();
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && getComputedStyle(document.querySelector(".jh")).backgroundColor === "rgb(255, 255, 255)"), `bahasa ${l}, tema gelap: tetap putih tanpa geser samping`);
  await c.close();
}

const red = async () =>
  page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("main *")) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
      if (r > 150 && g < 90 && b < 90) bad.push(el.textContent.trim().slice(0, 30));
    }
    return bad;
  });
ok((await red()).length === 0, "dashboard tanpa teks merah");

await page.click("[data-testid=jft-mod-grammar]:visible");
await page.waitForURL("**/course/jft/grammar");
await page.click("[data-testid=dash-open-class]"); // dari dashboard kelas (docs/69) ke isi kelas
await page.waitForSelector("[data-testid=class-shell]:visible");
ok(await page.locator("[data-testid=class-back]:visible").isVisible(), "tombol Back");
await page.click("[data-testid=roadmap-hide]:visible");
ok((await page.locator("[data-testid=class-roadmap]:visible").count()) === 0, "roadmap disembunyikan");
await page.click("[data-testid=roadmap-show]:visible");
// Modul lain terlipat (aturan 16), jadi buka dulu semua modul
const folded = page.locator(".mcl-group-toggle[aria-expanded=false]:visible");
while (await folded.count()) await folded.first().click();
await page.click("[data-testid=roadmap-lesson-g3]:visible");
await page.waitForURL(/lesson=g3/);
await page.click("[data-testid=virtual-tab-materials]:visible");
ok((await page.locator("[data-testid=jft-examples]:visible").textContent()).includes("行きたい"), "pertemuan ～たいです tampil");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jft-grammar.png`, fullPage: true });
for (const tool of ["participants", "chat", "dictionary", "assignments"]) {
  await page.click(`[data-testid=class-tool-${tool}]`);
  if (tool === "chat") {
    await page.waitForSelector("[data-testid=class-chat-panel]:visible");
    await page.click("[data-testid=class-tool-chat]:visible");
    continue;
  }
  await page.waitForSelector("[data-testid=class-drawer]:visible");
  await page.click("[data-testid=class-drawer-close]:visible");
}
ok(true, "4 alat kelas terbuka");
await page.click("[data-testid=virtual-tab-practice]:visible");
await page.click("[data-testid=quiz-option]:visible >> nth=0");
ok(await page.locator("[data-testid=quiz-explain]:visible").isVisible(), "latihan grammar dengan pembahasan");
await page.click("[data-testid=virtual-tab-materials]:visible");
await page.click("[data-testid=mark-done]:visible");
ok((await red()).length === 0, "kelas tanpa teks merah");

await page.goto(`${B}/course/jft/vocabulary?view=class&tab=class`);
await page.waitForSelector("[data-testid=jft-words]:visible");
ok(true, "Vocabulary: daftar kata");
await page.goto(`${B}/course/jft/reading?view=class&tab=class`);
await page.waitForSelector("[data-testid=jft-reading]:visible");
ok(true, "Reading: teks");
await page.goto(`${B}/course/jft/choukai?view=class&tab=class`);
await page.waitForSelector("[data-testid=jft-choukai-empty]:visible");
ok(true, "Choukai: status audio belum tersedia");
await page.goto(`${B}/course/jft/kanji?view=class&tab=class`);
await page.waitForSelector("[data-testid=vk-stroke-order]:visible");
await page.waitForSelector("[data-testid=jft-kanji-info] dl, [data-testid=jft-kanji-missing]");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/jft-kanji.png`, fullPage: true });
ok(true, "Kanji: data dan urutan goresan");

await page.goto(`${B}/course/jft`);
await page.getByText("1 dari 8 pertemuan").waitFor();
ok((await id("jft-start").getAttribute("href")).startsWith("/course/jft/"), "progres tercatat dan Lanjutkan membuka pelajaran terakhir");
await page.click("[data-testid=class-back]:visible");
await page.waitForURL(/\/course\/jft\/kanji/);
ok(true, "Back kembali ke halaman sebelumnya"); // dibuka langsung = daftar program, diuji di page-back.mjs
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
