// E2E tab Latihan, Materi, dan Catatan yang ramping (docs/182): ukuran, warna (tanpa merah muda, panel tanggal kuning),
// tombol merah di bawah layar ponsel, dan buku catatan terbuka, di enam kelas dan JFT. Butuh backend STUDENT_PORTAL_GATE=false.
// ONLY=1440 atau ONLY=360 menjalankan satu lebar saja.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const ROOMS = [
  ["grammar", "/grammar/learn?level=5"], ["kanji", "/kanji/learn"], ["vocabulary", "/vocabulary/learn"], ["reading", "/practice/reading/class"],
  ["choukai", "/practice/choukai/learning/class"], ["intro", "/course/introduce-to-japanese/class"], ["jft", "/course/jft/grammar?view=class"],
];
const CALM = "rgb(228, 233, 241)";

/** Warna merah muda atau bayangan merah yang masih terlihat di isi tab. */
const pink = () => {
  const found = new Set();
  for (const e of document.querySelectorAll(".ctb *")) {
    if (!e.getClientRects().length) continue;
    const c = getComputedStyle(e);
    const colors = [c.backgroundColor, c.backgroundImage, c.boxShadow];
    for (const side of ["Top", "Right", "Bottom", "Left"]) if (parseFloat(c[`border${side}Width`])) colors.push(c[`border${side}Color`]);
    for (const value of colors)
      for (const [, r, g, b, a] of value.matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/g))
        if (a !== "0" && r > 200 && g > 120 && r - g > 8 && Math.abs(g - b) < 22) found.add(`${e.className} ${r},${g},${b}`);
  }
  return [...found];
};

const browser = await chromium.launch();
const run = async (width, height) => {
  const c = await browser.newContext({ viewport: { width, height }, locale: "id-ID", reducedMotion: "reduce", hasTouch: width < 700, extraHTTPHeaders: { origin: B } });
  await c.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  ok((await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } })).ok(), `akun masuk (${width}px)`);
  const errors = [];
  const phone = width < 821;
  const visit = async ([name, path]) => {
    const p = await c.newPage();
    p.on("pageerror", (e) => errors.push(`${name}: ${e}`));
    const at = (id) => p.getByTestId(id).filter({ visible: true });
    const tight = async (what) => {
      await p.waitForTimeout(400);
      ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name} ${width}px: ${what} tanpa geser samping`);
    };
    await p.goto(B + path);
    await at("virtual-tab-board").click();
    await at("board-material-list").click();
    await p.locator(".ctb.is-material").waitFor();
    for (const sub of ["class", "slide", "material"]) {
      const tab = at(`class-tab-${sub}`);
      if (!(await tab.count())) continue;
      await tab.click();
      await p.waitForTimeout(700);
      await tight(`Materi ${sub}`);
      const left = await p.evaluate(pink);
      ok(!left.length, `${name} ${width}px: Materi ${sub} tanpa merah muda ${left.slice(0, 3)}`);
      if (sub !== "class") continue;
      const size = await p.evaluate(() => [...document.querySelectorAll(".ctb-bar :is(.gr-tool, .dk-icon-btn)")].map((b) => b.getBoundingClientRect().height));
      ok(size.every((h) => h <= (phone ? 40 : 34)), `${name} ${width}px: tombol di baris tab ringkas`);
      if (phone && (await p.locator(".ctb-dock").count())) {
        const box = await p.locator(".ctb-dock > button").boundingBox();
        const face = await p.locator(".scr-bubble").boundingBox();
        ok(box.y + box.height <= height && box.y > height - 90 && box.x + box.width <= face.x, `${name} ${width}px: tombol merah di bawah layar, tidak tertutup foto Sensei`);
      }
    }
    if (name === "intro") {
      await p.locator(".im-extras > .im-tabs button").last().click();
      ok((await p.locator(".im-extras .jh-panel.is-red").evaluate((e) => getComputedStyle(e).backgroundColor)) === CALM, `${name} ${width}px: panel tanggal selesai abu muda (docs/220)`);
    }

    await at("virtual-tab-practice").click();
    // JFT memakai kuis singkatnya sendiri, enam kelas lain memakai Latihan per materi
    await p.locator(name === "jft" ? ".ctb.is-practice button" : ".ctb.is-practice .mpr-modes").first().waitFor();
    await tight("Latihan");
    const picked = p.locator(".mpr-pill[aria-pressed=true]").first();
    if (await picked.count()) {
      ok((await picked.evaluate((e) => getComputedStyle(e).backgroundImage)).includes("gradient"), `${name} ${width}px: pilihan Latihan emas`);
      ok((await picked.boundingBox()).height <= (phone ? 60 : 34), `${name} ${width}px: pilihan Latihan ringkas`);
    }

    await at("virtual-tab-notes").click();
    await p.locator(".ctb.is-notes .scr-book.is-open").waitFor();
    if (await at("note-show").count()) await at("note-show").click();
    await tight("Catatan");
    const [a, b] = await p.evaluate(() => [...document.querySelectorAll(".ctb-page")].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; }));
    ok(phone ? b.y > a.y : b.x > a.x && Math.abs(a.y - b.y) < 2, `${name} ${width}px: buku terbuka dua halaman`);
    ok(await at("note-save").isVisible(), `${name} ${width}px: tombol Simpan ada`);
    if (!phone) {
      const foot = await p.locator(".scr-foot").boundingBox();
      ok(foot.y + foot.height <= height + 1, `${name} ${width}px: tab Catatan satu layar, garis hijau bawah terlihat`);
    }
    const goal = at("dash-goal");
    if (await goal.count()) ok((await goal.evaluate((e) => getComputedStyle(e).backgroundColor)) === CALM, `${name} ${width}px: "Kapan modul ini selesai?" abu muda (docs/220)`);
    await p.close();
  };
  await Promise.all([0, 1].map(async (half) => { for (const [i, r] of ROOMS.entries()) if (i % 2 === half) await visit(r); }));
  ok(!errors.length, `tanpa galat halaman (${width}px) ${errors.slice(0, 2)}`);
  await c.close();
};
for (const [w, h] of [[1440, 900], [390, 844], [360, 740]]) if (!process.env.ONLY || +process.env.ONLY === w) await run(w, h);
await browser.close();
console.log("SEMUA LULUS");
