// E2E Persiapan & Simulasi Ujian JLPT (docs/109): lima level mengubah kemampuan dan enam bekal, angkanya sama dengan API,
// video diputar di tempat sampulnya, kalimat Penting terlihat bersama videonya di ponsel, hasil simulasi atau keadaan kosong
// yang jujur, tujuan mengisi Study Planner, tiga bahasa, halaman level, tanpa teks merah, tata letak rata container.
// Butuh akun admin lokal. SHOTS=folder untuk menyimpan screenshot.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID", deviceScaleFactor: SHOTS ? 2 : 1 });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await ctx.newPage();
const id = (x) => page.locator(`[data-testid=${x}]:visible`);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const login = await page.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
ok(login.ok(), "login");

await page.goto(`${B}/course`);
await id("course-open-jlpt").click();
await page.waitForURL("**/course/jlpt");
await id("jlpt-hub").waitFor();
ok((await id("class-back").count()) === 1 && (await page.locator("h1:visible").innerText()).replace(/\s+/g, " ") === "Persiapan & Simulasi Ujian JLPT", "tombol Kembali dan satu judul");
ok(!(await page.locator("[data-testid=jlpt-countdown], [data-testid=jlpt-aside], [data-testid=jlpt-overview]").count()), "tampilan hub lama sudah tidak ada");

// Lima level: status dan enam bekal sama dengan API
const overview = async (lv) => (await page.request.get(`${B}/api/v1/jlpt/overview${lv ? `?level=${lv}` : ""}`)).json();
const base = await overview();
ok((await id(`jlpt-level-${base.level}`).getAttribute("aria-pressed")) === "true", "level target siswa terpilih lebih dulu");
for (const lv of [5, 4, 3, 2, 1]) {
  await id(`jlpt-level-${lv}`).click();
  await page.waitForFunction((h) => document.querySelector("#jh-ability").innerText === h, `Yang bisa kamu pahami di N${lv}`);
  const d = await overview(lv);
  const v = d.modules.find((m) => m.key === "vocabulary");
  const want = v.total ? `${Math.round((v.done / v.total) * 100)}%` : "Belum ada materi";
  await page.waitForFunction((x) => document.querySelector("[data-testid=jlpt-mod-vocabulary] .jh-val").innerText === x, want);
  const pct = Math.floor(d.levels.find((x) => x.level === lv).progress_pct ?? 0);
  ok((await id(`jlpt-state-${lv}`).innerText()) === (pct >= 100 ? "Sudah dikuasai" : pct ? `${pct}% dikuasai` : "Belum dimulai"), `N${lv}: status dan Kotoba ${want} dari API`);
  const hrefs = await id("jlpt-modules").locator("a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  ok(hrefs.length === 6 && hrefs.every((h) => h.includes(`level=${lv}`)) && (await id("jlpt-learn").getAttribute("href")) === `/course/jlpt/n${lv}`, `N${lv}: enam bekal membuka level yang sama`);
}
await id("jlpt-level-4").click();

// Hasil simulasi: nyata bila ada, jujur bila belum ada, dan setiap bagian punya langkah
const mock = (await (await page.request.get(`${B}/api/v1/practice/sessions?limit=100`)).json()).filter((s) => s.mode === "mock" && ["submitted", "expired"].includes(s.status) && s.estimated_result?.level).sort((a, b) => (b.submitted_at ?? b.started_at).localeCompare(a.submitted_at ?? a.started_at))[0];
if (mock) {
  await id("jlpt-score").waitFor();
  ok((await id("jlpt-score").innerText()).startsWith(String(Math.round(mock.estimated_result.total_estimate))), "nilai sama dengan simulasi terakhir");
}
for (const key of ["kanji", "vocabulary", "grammar", "reading", "listening"]) {
  await id(`jlpt-part-${key}`).click();
  ok((await id("jlpt-steps").locator("a").count()) === 3, `${key}: tiga langkah belajar`);
}
await page.route("**/api/v1/practice/sessions?limit=100", (r) => r.fulfill({ json: [] }));
await page.reload();
await id("jlpt-no-result").getByText("Belum ada hasil simulasi").waitFor();
ok(!/\d+%/.test(await id("jlpt-part-kanji").innerText()), "tanpa simulasi: tidak ada angka karangan");
await page.unroute("**/api/v1/practice/sessions?limit=100");

// Video: belum dimuat sebelum ditekan, gagal = pesan, diputar di tempat sampulnya, selesai = kembali ke sampul
const FILM = "**/home/smart-exam-room.mp4";
ok(!(await page.locator("[data-testid=jlpt-demo] video").count()), "video belum dimuat sebelum ditekan");
ok((await id("jlpt-note").innerText()).startsWith("Penting: JLPT dan JFT di MANABI adalah simulasi latihan"), "kalimat Penting di bawah video");
const area = await id("jlpt-demo").boundingBox();
await page.route(FILM, (r) => r.abort());
await id("jlpt-demo-play").click();
await page.getByText("Video belum bisa diputar").waitFor();
ok(await id("jlpt-demo-play").isVisible(), "video gagal: kembali ke sampul dengan pesan");
await page.unroute(FILM);
const h264 = await page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"'));
if (h264) {
  await id("jlpt-demo-play").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=jlpt-demo-video]")?.currentTime > 0.5);
  const v = await id("jlpt-demo-video").boundingBox();
  ok(Math.abs(v.width - area.width) < 1 && Math.abs(v.height - area.height) < 1, "video diputar di tempat sampulnya");
  await page.evaluate(() => { const e = document.querySelector("[data-testid=jlpt-demo-video]"); e.currentTime = e.duration - 0.3; });
  await id("jlpt-demo-play").waitFor();
  ok(true, "selesai diputar: kembali ke sampul");
} else console.log("- Chromium ini tanpa H.264, pemutaran dilewati");

// Tata letak di semua lebar: rata container, tanpa geser samping, kartu sebaris sama tinggi, tanpa teks merah
const layout = async (name) => {
  for (const w of [1728, 1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll(".jh, .jlh")].find((e) => e.offsetParent), box = root.getBoundingClientRect();
      const wrap = document.querySelector(".lp-chrome .lp-wrap"), h = wrap.getBoundingClientRect(), css = getComputedStyle(wrap);
      const rows = {};
      for (const c of root.querySelectorAll(".jh-levels button")) { const b = c.getBoundingClientRect(); (rows[Math.round(b.top)] ??= new Set()).add(Math.round(b.height)); }
      const red = [...root.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).filter((e) => { const m = getComputedStyle(e).color.match(/\d+/g).map(Number); return m[0] > 150 && m[1] < 90 && m[2] < 90; }).map((e) => e.textContent);
      const cut = [...root.querySelectorAll("h1, h2, h3, p, a, dt, dd, b")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 30));
      return { over: document.documentElement.scrollWidth - innerWidth, left: Math.round(box.left - h.left - parseFloat(css.paddingLeft)), right: Math.round(h.right - parseFloat(css.paddingRight) - box.right), uneven: Object.values(rows).some((s) => s.size > 1), red, cut };
    });
    ok(r.over <= 0 && !r.left && !r.right && !r.uneven && !r.red.length && !r.cut.length, `${name} ${w}px ${JSON.stringify(r)}`);
    if (SHOTS && [1440, 1024, 768, 390].includes(w)) await page.screenshot({ path: `${SHOTS}/${name}-${w}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
};
await layout("hub");
await page.setViewportSize({ width: 390, height: 844 });
const gap = await page.evaluate(() => document.querySelector("[data-testid=jlpt-note]").getBoundingClientRect().bottom - document.querySelector("[data-testid=jlpt-demo]").getBoundingClientRect().top);
ok(gap < 400 && (await id("jlpt-note").evaluate((e) => getComputedStyle(e).fontSize)) === "12px", `ponsel: kalimat Penting terlihat bersama videonya (${Math.round(gap)}px)`);
await page.setViewportSize({ width: 1440, height: 900 });

// Tujuan -> Study Planner dengan level dan tanggal yang dipilih
const day = new Date(Date.now() + 200 * 864e5).toISOString().slice(0, 10);
await id("jlpt-goal").getByRole("button", { name: "Kuliah di Jepang" }).click();
await id("jlpt-goal").getByRole("button", { name: "N3" }).click();
await id("jlpt-goal").locator("input[type=date]").fill(day);
ok((await id("jlpt-promise").innerText()) === "Aku belajar bahasa Jepang untuk kuliah di Jepang. Langkah berikutnya, N3.", "janji belajar mengikuti pilihan");
await id("jlpt-plan").click();
await page.waitForURL(/\/planner\?/);
await page.locator("#gen-exam").waitFor();
ok((await page.locator("#gen-exam").inputValue()) === day && (await page.locator("#gen-level").inputValue()) === "3", "Study Planner terisi level dan tanggal pilihan");
await page.goBack();
await id("jlpt-hub").waitFor();
ok(/kuliah/.test(await id("jlpt-promise").innerText()), "tujuan diingat di perangkat");

// Bahasa Inggris dan Jepang, juga di perangkat bertema gelap
for (const [l, h] of [["en", "Pass the JLPT, then where?"], ["ja", "JLPTに合格したら、どこへ？"]]) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", storageState: await ctx.storageState() });
  await c.addInitScript((x) => localStorage.setItem("manabi.locale", x), l);
  const p = await c.newPage();
  await p.goto(`${B}/course/jlpt`);
  await p.getByRole("heading", { name: h }).waitFor();
  const bg = await p.evaluate(() => getComputedStyle(document.querySelector(".jh")).backgroundColor);
  ok(bg === "rgb(255, 255, 255)" && (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), `bahasa ${l}, tema gelap: halaman tetap putih tanpa geser samping`);
  await c.close();
}

await id("jlpt-level-4").click();
await id("jlpt-start").click();
await page.waitForURL("**/course/jlpt/n4");
await id("jlpt-level-page").waitFor();
const hrefs = await page.locator("[data-testid=jlpt-level-page] [data-testid^=jlpt-module-]").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
ok(hrefs.length === 6 && hrefs.every((h) => h.includes("level=4")), `enam modul N4: ${hrefs.join(" ")}`);
await layout("level");
await page.goto(`${B}/course/jlpt?level=3`);
ok(new URL(page.url()).pathname === "/course/jlpt/n3", "alamat lama ?level=3 dialihkan ke /course/jlpt/n3");
await id("jlpt-module-mock").click();
await page.waitForURL(/\/exam\/jlpt\?level=3/);
ok(true, "Mock Exam terbuka dengan level");
await page.goto(`${B}/course/jlpt`);
await id("jlpt-enter-exam-room").click();
await page.waitForURL("**/exam");
ok(true, "Masuk Smart Exam Room membuka /exam");
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
