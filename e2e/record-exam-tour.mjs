// Merekam video ruang ujian untuk layar pertama halaman promosi Smart Exam Room (docs/158), tiga bahasa, tanpa suara.
// Ruangnya asli dan soalnya soal contoh (docs/123). Jam halaman dijalankan per gambar, jadi hasilnya mulus di komputer mana pun.
// Butuh akun demo lokal berperan admin, soal N3 dari e2e/exam-setup-seed.py supaya angka di kartu ujian terisi, dan ffmpeg:
//   node e2e/record-exam-tour.mjs   -> frontend/public/exam/promo/ruang-{id,en,ja}.mp4 + .webp, lalu salin TOUR yang dicetak ke shots.ts
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { EXAM_PROMO_TEXT } from "../frontend/src/components/exam/promo/exam-promo-text.ts";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || fileURLToPath(new URL("../frontend/public/exam/promo/", import.meta.url));
const FPS = 25;
const SAMPLE = { id: "Soal contoh", en: "Sample questions", ja: "見本の問題" };
const HIDE = `nextjs-portal, .lp-header, .lp-promo, .mcl-crumbs, .snf, [data-testid=preview-notice], [data-testid=exam-open], [data-testid^=sensei-float], [data-testid^=setup-sample] { display: none !important }
  html { scroll-behavior: auto !important } * { caret-color: transparent !important } body { padding-bottom: 46px !important }
  #tour-bar { position: fixed; z-index: 99998; inset: auto 0 0; display: flex; align-items: center; justify-content: space-between; height: 46px; padding: 0 24px; background: #10131c; color: #fff; font: 700 19px/1 var(--font-sans-latin), var(--font-sans-jp), sans-serif }
  #tour-bar b { margin-right: 12px; color: #ffd45e } #tour-bar span:last-child { font-size: 15px; font-weight: 500 }
  #tour-at { position: fixed; z-index: 99999; left: 0; top: 0; width: 30px; height: 30px; pointer-events: none }
  #tour-at i { position: absolute; left: -21px; top: -21px; width: 44px; height: 44px; border: 4px solid #ffb400; border-radius: 50%; opacity: 0 }`;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

async function record(browser, lang) {
  const dir = mkdtempSync(join(tmpdir(), `tour-${lang}-`));
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, reducedMotion: "reduce", locale: "id-ID", timezoneId: "Asia/Jakarta" });
  c.setDefaultTimeout(60000);
  const login = await c.request.post(`${B}/api/v1/auth/login`, { data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" } });
  if (!login.ok()) throw new Error("Akun demo tidak bisa masuk");
  await c.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  await c.clock.install();
  const p = await c.newPage();
  const list = [];
  const marks = [];
  let time = 0, x = 900, y = 420, chapter = 0;

  /** Satu gambar yang tampil selama ms, lalu jam halaman maju sebanyak itu. */
  const frame = async (ms = 1000 / FPS) => {
    const file = join(dir, `${String(list.length).padStart(4, "0")}.jpg`);
    await p.screenshot({ path: file, type: "jpeg", quality: 90 });
    list.push(`file '${file}'\nduration ${(ms / 1000).toFixed(3)}`);
    time += ms / 1000;
    await p.clock.runFor(ms);
  };
  const hold = async (s, step = 1000) => { for (let left = s * 1000; left > 0; left -= step) await frame(Math.min(left, step)); };
  const draw = () => p.evaluate(([css, bar, cx, cy]) => {
    if (!document.getElementById("tour-css")) document.head.append(Object.assign(document.createElement("style"), { id: "tour-css", textContent: css }));
    for (const [id, html] of [["tour-bar", bar], ["tour-at", '<i></i><svg viewBox="0 0 24 24" width="30"><path d="M3 2l17 9-7.4 2.1L9 20z" fill="#10131c" stroke="#fff" stroke-width="1.6"/></svg>']]) {
      let el = document.getElementById(id);
      if (!el) document.body.append((el = Object.assign(document.createElement("div"), { id })));
      if (el.dataset.is !== html) { el.innerHTML = html; el.dataset.is = html; }
    }
    document.getElementById("tour-at").style.transform = `translate(${cx}px, ${cy}px)`;
  }, [HIDE, `<span><b>${chapter + 1}/5</b>${EXAM_PROMO_TEXT[lang].chapters[chapter]}</span><span>${SAMPLE[lang]}</span>`, x, y]);
  /** Menunggu halaman berikutnya tanpa merekam. Jamnya tetap harus jalan supaya aplikasinya bekerja. */
  const ready = async (el) => {
    for (let i = 0; i < 600 && !(await el.isVisible()); i++) { await p.clock.runFor(100); await new Promise((r) => setTimeout(r, 60)); }
    if (!(await el.isVisible())) throw new Error(`Tidak muncul: ${el}`);
    await p.clock.runFor(600);
    await draw();
  };
  const go = async (el, at = 0.5) => {
    const b = await el.boundingBox();
    const [x0, y0, x1, y1] = [x, y, b.x + b.width * at, b.y + b.height * 0.55];
    const n = Math.max(8, Math.min(18, Math.round(Math.hypot(x1 - x0, y1 - y0) / 30)));
    for (let i = 1; i <= n; i++) { const t = ease(i / n); x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t; await draw(); await frame(); }
    await p.mouse.move(x, y);
  };
  const ring = async (n, of) => p.evaluate(([a, b]) => { const e = document.querySelector("#tour-at i"); e.style.opacity = b === a ? 0 : 1 - a / b; e.style.transform = `scale(${0.5 + (a / b) * 0.9})`; }, [n, of]);
  const press = async (el, at) => {
    await go(el, at);
    await frame(120);
    await el.evaluate((e) => e.click());
    for (let i = 1; i <= 7; i++) { await ring(i, 7); await frame(); }
  };
  const scroll = async (to, n = 18) => {
    const from = await p.evaluate(() => scrollY);
    const end = Math.max(0, Math.min(to, await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)));
    for (let i = 1; i <= n; i++) { await p.evaluate((v) => scrollTo(0, v), from + (end - from) * ease(i / n)); await frame(); }
  };
  const topOf = (el) => el.evaluate((e) => e.getBoundingClientRect().top + scrollY);
  const start = async (n) => { chapter = n; marks.push(Math.round(time * 10) / 10); await draw(); };
  const jump = async (to) => { await p.evaluate((v) => scrollTo(0, v), to); await draw(); };

  // 1. Kartu ujian
  await p.goto(`${B}/exam?type=jft&level=3#pilih`);
  const card = p.locator("#pilih");
  await ready(p.getByTestId("pick-exam-jlpt"));
  await ready(card.getByText(/\b60\b/).first());
  await p.clock.runFor(1500);
  await p.clock.pauseAt(new Date(Date.now() + 3600_000));
  await jump((await topOf(card)) - 10);
  await start(0);
  await hold(0.9);
  await press(p.getByTestId("pick-exam-jlpt"));
  await ready(card.getByText(/\b140\b/).first());
  await hold(1.6);
  await scroll((await topOf(p.getByTestId("setup-start"))) - 470);
  await go(p.getByTestId("setup-start"));
  for (let i = 1; i <= 7; i++) { await ring(i, 7); await frame(); }
  // Tombol siswa menyusun soal dari bank soal lokal, jadi yang dibuka ruang yang sama dengan soal contoh
  await p.getByTestId("setup-sample").evaluate((e) => e.click());

  // 2. Menjawab
  const q = p.getByTestId("sim-question");
  const option = (i) => q.locator("fieldset label").nth(i);
  await ready(q);
  await jump(0);
  // Sampul = ruang saat soalnya dikerjakan, tanpa baris keterangan dan kursor rekaman
  const bare = await p.addStyleTag({ content: "#tour-bar, #tour-at { visibility: hidden }" });
  await p.screenshot({ path: join(dir, "cover.png") });
  await bare.evaluate((e) => e.remove());
  await start(1);
  await hold(1);
  await go(p.locator("[role=timer]").first(), -0.08);
  await hold(2);
  await scroll((await topOf(q)) - 14);
  for (const [i, pause] of [[1, 0.8], [0, 0.6], [2, 0.6]]) {
    await press(option(i), 0.3);
    await hold(pause, 300);
    await press(p.getByTestId("sim-next"));
    await hold(0.3, 300);
  }
  const quick = async (n, pick = () => 1) => {
    for (let i = 0; i < n; i++) {
      await option(pick(i)).evaluate((e) => e.click());
      await p.clock.runFor(150);
      await p.getByTestId("sim-next").evaluate((e) => e.click());
      await p.clock.runFor(150);
    }
  };
  const close = async () => {
    await p.getByTestId("hand-in-go").evaluate((e) => e.click());
    for (let i = 0; i < 100 && (await p.getByRole("dialog").isVisible()); i++) { await p.clock.runFor(100); await new Promise((r) => setTimeout(r, 40)); }
  };
  await quick(5);
  await close();
  await quick(8, (i) => i % 3);
  await close();

  // 3. Mendengar, sekali putar
  const sound = p.getByTestId("once-play");
  await ready(sound);
  await jump((await topOf(q)) - 14);
  await start(2);
  await hold(1);
  await press(sound);
  for (let i = 0; i < 40 && (await p.getByTestId("once-audio").getAttribute("data-state")) !== "used"; i++) await frame(120);
  await press(option(1), 0.3);
  await hold(1);
  await p.getByTestId("sim-next").evaluate((e) => e.click());
  await p.clock.runFor(200);
  await quick(2);
  await option(0).evaluate((e) => e.click());
  await p.clock.runFor(400);

  // 4. Mengumpulkan
  await jump((await topOf(q)) - 14);
  await start(3);
  await hold(0.6);
  await press(p.getByTestId("sim-next"));
  await ready(p.getByTestId("hand-in-go"));
  await hold(1.8);
  await press(p.getByTestId("hand-in-go"));

  // 5. Hasil
  await ready(p.getByTestId("mock-result"));
  await jump(0);
  [x, y] = [1246, 330];
  await start(4);
  await hold(2.6);
  await scroll((await topOf(p.getByText("解答用紙").first())) - 14);
  await hold(2.4);
  await scroll((await topOf(p.getByTestId("ai-analysis"))) - 14, 26);
  await hold(3.4);

  await c.close();
  // concat butuh berkas terakhir ditulis sekali lagi supaya lamanya dipakai
  writeFileSync(join(dir, "list.txt"), `${list.join("\n")}\n${list.at(-1).split("\n")[0]}\n`);
  const ff = (...a) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" });
  const mp4 = join(OUT, `ruang-${lang}.mp4`);
  ff("-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"), "-vf", `fps=${FPS},scale=1600:900:flags=lanczos`, "-an", "-c:v", "libx264", "-crf", "24", "-preset", "medium", "-tune", "animation", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4);
  ff("-i", join(dir, "cover.png"), "-vf", "scale=1600:900:flags=lanczos", "-c:v", "libwebp", "-quality", "84", join(OUT, `ruang-${lang}.webp`));
  console.log(`  ${lang}: { seconds: ${Math.round(time)}, marks: [${marks.join(", ")}] },`);
}

const browser = await chromium.launch();
// Tiap bahasa berjalan sendiri, jadi direkam bersamaan
await Promise.all((process.env.LANGS || "id,en,ja").split(",").map((l) => record(browser, l)));
await browser.close();
