// E2E halaman penjelasan Introduce to Japanese (docs/163): terbuka untuk tamu, buku latihan hiragana (docs/191), 13 minggu, dan tombol masuknya untuk tamu, akun
// tanpa program, siswa, dan akun official. Siswa dan official langsung di ruang Smart Classroom, di pelajaran berikutnya.
// Butuh backend lokal STUDENT_PORTAL_GATE=true dan admin di E2E_EMAIL. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = "/course/introduce-to-japanese";
const { OUT } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const errors = [];
const open = async (name, width = 1440, lang = "id") => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 780 : 900 }, locale: "id-ID", hasTouch: width < 800 });
  await ctx.addInitScript((l) => localStorage.getItem("manabi.locale") ?? localStorage.setItem("manabi.locale", l), lang);
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
  return { ctx, page, at: (id) => page.getByTestId(id) };
};
const post = async (ctx, path, data) => {
  const r = await ctx.request.post(`${B}/api/v1/${path}`, { data });
  if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`);
  return r.json().catch(() => null);
};
const login = async (page, id, password) => {
  await page.goto(`${B}/login`);
  await page.fill("#identifier", id);
  await page.fill("#password", password);
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
};

/** Isi halamannya, dibuka tamu lewat menu Jelajahi. */
const content = async () => {
  const { page, at, ctx } = await open("tamu");
  await page.goto(`${B}/`);
  await page.locator("[data-testid=lp-explore]:visible").first().click();
  await page.locator(`[data-testid=lp-panel] a[href="${PAGE}"]`).first().click();
  await at("intro-hub").waitFor();
  ok(new URL(page.url()).pathname === PAGE, "tamu bisa membuka halamannya tanpa login");
  ok((await page.locator("h1:visible").count()) === 1 && /kaushan/i.test(await page.locator("h1:visible").evaluate((n) => getComputedStyle(n).fontFamily)), `satu judul, huruf kuas beranda (${await page.locator("h1:visible").evaluate((n) => getComputedStyle(n).fontFamily.slice(0, 60))})`);
  ok((await page.locator(".ix-hero").evaluate((n) => getComputedStyle(n).backgroundColor)) === "rgb(255, 212, 94)", "warna kuning beranda");
  // Buku latihan hiragana (docs/191): bergerak, bisa dijeda, dan papan, rumah, serta pita birunya sudah tidak ada
  const book = at("intro-kana-book");
  const ink = () => book.locator("canvas.is-right").evaluate((c) => c.toDataURL());
  const moves = async () => { const x = await ink(); await page.waitForTimeout(900); return x !== (await ink()); };
  ok((await page.locator(".ix-sign, .ix-town, .ix-line, .ix-stops, .train").count()) === 0, "papan biru, rumah, dan pita tahap tidak ada");
  ok((await page.locator(".ix-open").innerText()).trim() === "" && !!(await page.locator(".ix-open").getAttribute("aria-label")), "bukunya tanpa tulisan lain, dengan keterangan untuk pembaca layar");
  ok(await moves(), "hiragana di buku ditulis goresan demi goresan");
  await book.locator("button").click();
  await page.waitForTimeout(100);
  ok(!(await moves()), "tombol jeda menghentikan tulisannya");
  await book.locator("button").click();
  ok(await moves(), "tombol putar melanjutkannya");
  ok((await page.locator("[data-testid=lp-footer]:visible").count()) === 1, "bagian bawah sama dengan beranda");
  let days = 0;
  for (let n = 1; n <= 13; n++) { await at(`intro-week-${n}`).click(); days += await at("intro-week").locator("li").count(); }
  ok(days === 65, `13 minggu berisi ${days} hari`);
  ok((await page.locator(".ix-gate li").count()) === 4 && (await page.locator(".ix-day li").count()) === 6, "empat gerbang dan enam sesi");
  ok((await page.locator(".ix-book dt").allInnerTexts()).join() === "65,36,228,101", "angka buku dari data kurikulum");
  ok((await at("intro-curriculum").getAttribute("href")) === "/about/kurikulum", "tautan ke halaman Kurikulum");
  ok((await page.locator(".ix a[href='/sources#kanjivg']").count()) === 1, "sumber goresan cukup satu tautan");
  ok((await page.locator(".avr-chalk, .im-street, [data-testid=intro-name]").count()) === 0, "isi halaman lama tidak ada");
  for (const i of [0, 1]) {
    await page.goto(B + PAGE);
    await at("intro-enter").nth(i).click();
    await at("virtual-classroom").waitFor();
    ok(new URL(page.url()).pathname === `${PAGE}/class` && (await at("guest-join").count()) === 1, `tamu: tombol ${i + 1} membuka ruang kelas dengan materi contoh`);
  }
  await ctx.close();
};

const look = async (lang) => {
  const { page, at, ctx } = await open(`rapi ${lang}`, 1440, lang);
  for (const width of [1920, 1440, 1100, 1024, 821, 390, 360]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto(B + PAGE);
    await at("intro-hub").waitFor();
    const gap = await page.evaluate(() => {
      const box = document.querySelector(".ix-open").getBoundingClientRect();
      const text = Math.max(...[...document.querySelectorAll(".ix-say :is(h1 span, .ix-lead, a)")].map((e) => e.getBoundingClientRect().right));
      return { right: Math.round(document.documentElement.clientWidth - box.right), text: Math.round(box.left - text) };
    });
    ok(width < 821 ? gap.right === 16 : gap.right >= 74 && gap.text >= 24, `${lang} ${width}: jarak buku ${gap.right}px dari kanan, ${gap.text}px dari tulisan`);
    const m = await page.evaluate(messy, ".ix");
    ok(!m.length, `${lang} ${width} rapi ${m.join(" | ")}`);
    const line = await page.evaluate(() => {
      const left = (s) => { const e = document.querySelector(s), c = getComputedStyle(e); return Math.round(e.getBoundingClientRect().left + parseFloat(c.paddingLeft)); };
      return [left(".lp-header-row"), left(".ix-row"), left(".ix .mcl-crumbs")];
    });
    ok(line[1] === line[2] && (width < 800 || Math.abs(line[0] - line[1]) <= 1), `${lang} ${width}: sejajar dengan panel atas (${line})`);
    if (OUT) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      if ([1440, 390].includes(width) || lang === "id") await page.screenshot({ path: `${OUT}/intro-${lang}-${width}.png`, fullPage: true });
    }
  }
  await ctx.close();
};

const noProgram = async () => {
  const { page, at, ctx } = await open("tanpa program");
  await post(ctx, "auth/register", { email: `intro-tanpa-${Date.now()}@example.com`, password: "Password123", display_name: "Uji" });
  await page.goto(B + PAGE);
  await at("intro-enter").first().click();
  await at("virtual-classroom").waitFor();
  ok((await at("guest-join").getAttribute("href")) === "/program", "tanpa program: ruang kelas terbuka dengan materi contoh");
  await ctx.close();
};

const enter = async (who, id, password, width, start) => {
  const { page, at, ctx } = await open(`${who} ${width}`, width);
  await login(page, id, password);
  await page.goto(B + PAGE);
  await at("intro-hub").waitFor();
  await page.waitForLoadState("networkidle");
  await at("intro-enter").first().click();
  await page.waitForURL((u) => u.pathname === `${PAGE}/class` && u.searchParams.get("view") === "class");
  await at("virtual-classroom").waitFor();
  const q = new URL(page.url()).searchParams;
  ok(q.get("lesson") === start && (await at("class-dashboard").count()) === 0, `${who} ${width}: langsung di ruang kelas, pelajaran ${q.get("lesson")}, tab ${q.get("tab")}`);
  ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${who} ${width}: ruangnya tanpa geser samping`);
  if (OUT) await page.screenshot({ path: `${OUT}/ruang-${who}-${width}.png` });
  await at("class-back").first().click();
  await page.waitForURL(B + PAGE);
  ok(true, `${who} ${width}: Kembali pulang ke halaman penjelasan`);
  await page.goto(`${B}${PAGE}/class?view=dashboard`);
  await at("virtual-classroom").waitFor();
  ok((await at("class-dashboard").count()) === 0, `${who} ${width}: alamat halaman depan lama membuka ruangnya`);
  await at("virtual-tab-notes").click();
  await at("dash-notes").waitFor();
  ok((await at("dash-goal").count()) === 1, `${who} ${width}: catatan, riwayat, dan tujuan ada di tab Catatan`);
  if (!(await at("virtual-class-exit").count())) await at("virtual-settings").click(); // di ponsel tombol Keluar ada di Pengaturan
  await at("virtual-class-exit").click();
  await page.waitForURL(`${B}/#program`);
  ok(true, `${who} ${width}: Keluar ke daftar program`);
  await ctx.close();
};
const student = async () => {
  const { ctx } = await open("daftar");
  const email = `intro-${Date.now()}@example.com`;
  await post(ctx, "auth/register", { email, password: "Password123", display_name: "Uji Intro" });
  const r = await post(ctx, "programs/enroll", { program: "jlpt", full_name: "Uji Intro", target_level: "N5", password: "Password123" });
  await ctx.close();
  await enter("siswa", JSON.stringify(r).match(/MNB-\d+-\d+/)[0], "Password123", 1440, "bh1");
};

// PART=isi hanya jalur masuk dan isinya, PART=rapi hanya ukuran layar
const { PART } = process.env;
if (PART !== "rapi") await Promise.all([content(), noProgram(), student(), enter("official", process.env.E2E_EMAIL || "demo@example.com", process.env.E2E_PASSWORD || "DemoPass123!", 360, "bh1")]);
if (PART !== "isi") await Promise.all(["id", "en", "ja"].map(look));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
