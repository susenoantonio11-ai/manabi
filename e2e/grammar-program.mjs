// E2E halaman penjelasan Grammar Master Class (docs/165): isinya untuk tamu, tombolnya untuk tamu, akun tanpa program, siswa, dan akun
// official, tiga bahasa, buku kumpulan pola di bagian atas (docs/194), dan kerapiannya dari 1920 sampai 360 px. Semua orang melihatnya dulu, siswa dan official masuk ke ruang lewat tombolnya.
// Butuh backend lokal STUDENT_PORTAL_GATE=true dan admin di E2E_EMAIL. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = "/grammar";
const { OUT, PART } = process.env;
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
/** Dari beranda, tekan Jelajahi lalu Grammar Master Class. */
const explore = async (page) => {
  await page.goto(`${B}/`);
  await page.locator("[data-testid=lp-explore]:visible").first().click();
  await page.locator(`[data-testid=lp-panel] a[href="${PAGE}"]`).first().click();
};
const LABEL = { program: "Lihat program Grammar Master Class", start: "Start learning", resume: "Lanjutkan belajar" };
const promo = async (who, page, at) => {
  await page.goto(B + PAGE);
  await at("grammar-hub").waitFor();
  await page.getByText(LABEL.program).first().waitFor(); // bahasa dari perangkat dipasang sesudah halaman tampil
  ok((await at("grammar-enter").first().innerText()) === LABEL.program, `${who}: tombolnya tetap "Lihat program"`);
  ok((await at("grammar-enter").evaluateAll((x) => x.map((a) => a.getAttribute("href")))).join() === "/grammar/learn,/grammar/learn", `${who}: dua tombolnya menuju ruang kelas`);
  await at("grammar-enter").first().click();
  await at("virtual-classroom").waitFor();
  ok((await at("guest-join").count()) === 1 && (await at("guest-lock").count()) === 0, `${who}: ruang kelas terbuka di materi contoh`);
};

/** Buku kumpulan pola: lima lembar N1 sampai N5 dengan huruf kuas hitam tanpa stabilo, dibalik satu per satu, bisa dijeda. */
const patternBook = async (page, at) => {
  const book = at("grammar-pattern-book");
  const sheet = book.locator(".gb-under > .gb-page");
  const seen = [];
  for (const n of [1, 2, 3, 4, 5, 1]) {
    await book.locator(`.gb-under > .gb-page.is-n${n}`).waitFor();
    seen.push(await sheet.locator("b").innerText());
    if (n === 5) ok((await sheet.locator("span").allInnerTexts()).includes("～てください"), "lembar N5 berisi pola N5");
  }
  ok(seen.join().replace(/\s/g, "") === "N1文型,N2文型,N3文型,N4文型,N5文型,N1文型", `lembarnya dibalik berurutan (${seen.join().replace(/\s/g, "")})`);
  await book.locator("button").click();
  const style = await sheet.locator("span").evaluateAll((x) => [...new Set(x.map((e) => { const c = getComputedStyle(e); return [c.color, c.backgroundColor, c.fontFamily.split(",")[0], c.writingMode].join(" "); }))]);
  ok(style.join() === 'rgb(20, 17, 13) rgba(0, 0, 0, 0) "MANABI Kuas" vertical-rl' && (await page.evaluate(() => document.fonts.check('16px "MANABI Kuas"', "型"))), "tinta hitam, huruf kuas, tegak, tanpa stabilo");
  await page.waitForTimeout(6000);
  ok((await sheet.getAttribute("class")).includes("is-n1") && !(await book.locator(".gb-back").count()), "dijeda: lembarnya tidak dibalik");
  const gap = await book.locator(".ix-open").evaluate((x) => Math.round(innerWidth - x.getBoundingClientRect().right));
  ok(gap === 76, `tepi buku 2 cm dari kanan layar (${gap}px)`);
};

const content = async () => {
  const { page, at, ctx } = await open("tamu");
  await explore(page);
  await at("grammar-hub").waitFor();
  ok(new URL(page.url()).pathname === PAGE, "tamu bisa membuka halamannya tanpa login");
  const h1 = page.locator("h1:visible");
  ok((await h1.count()) === 1 && /kaushan/i.test(await h1.evaluate((n) => getComputedStyle(n).fontFamily)), "satu judul, huruf kuas beranda");
  ok((await page.locator(".gx-hero").evaluate((n) => getComputedStyle(n).backgroundColor)) === "rgb(255, 212, 94)", "warna kuning beranda");
  ok((await page.locator("[data-testid=lp-footer]:visible").count()) === 1, "bagian bawah sama dengan beranda");
  await patternBook(page, at);
  let patterns = 0, gates = 0;
  for (const [level, weeks] of [[4, 12], [3, 15], [2, 14], [1, 14]]) {
    for (let n = 1; n <= weeks; n++) {
      await at(`grammar-week-${level}-${n}`).click();
      patterns += await at("grammar-week").locator("li").count();
      gates += /Gerbang \d\./.test(await at("grammar-week").innerText());
    }
  }
  ok(patterns === 505 && gates === 16 && (await h1.locator("xpath=..").innerText()).includes("505"), `55 minggu berisi ${patterns} pola dan ${gates} gerbang, sama dengan angka di judul`);
  const gate = [];
  for (const n of [4, 3, 2, 1]) gate.push(await at(`grammar-gate-${n}`).locator("td").first().innerText());
  ok(gate.join("|") === "15, 30, 50, 60|20, 40, 60, 75|20, 40, 60, 70|20, 40, 60, 70", "pertemuan gerbang dari data buku");
  for (const n of [4, 3, 2, 1]) {
    const book = at(`grammar-book-${n}`);
    await book.scrollIntoViewIfNeeded();
    await page.waitForFunction((x) => document.querySelector(`[data-testid=grammar-book-${x}] img`).naturalWidth > 0, n);
    ok((await book.locator("a").getAttribute("href")) === `/about/kurikulum#bunpou-n${n}`, `sampul N${n} tampil dan membuka penjelasan bukunya`);
  }
  await at("grammar-choice").nth(1).click();
  ok((await at("grammar-why").innerText()).includes("Belum tepat"), "jawaban yang salah diberi alasan");
  await at("grammar-choice").nth(0).click();
  ok((await at("grammar-why").innerText()).includes("Tepat"), "jawaban yang benar diberi alasan");
  await at("grammar-curriculum").click();
  await page.waitForURL(`${B}/about/kurikulum#bunpou-n4`);
  ok(true, "tautan ke halaman Kurikulum");
  await promo("tamu", page, at);
  await ctx.close();
};
const noProgram = async () => {
  const { page, at, ctx } = await open("tanpa program", 390);
  await post(ctx, "auth/register", { email: `grammar-tanpa-${Date.now()}@example.com`, password: "Password123", display_name: "Uji" });
  await promo("tanpa program", page, at);
  await ctx.close();
};

const enter = async (who, id, password, width, labels) => {
  const { page, at, ctx } = await open(`${who} ${width}`, width);
  await login(page, id, password);
  await explore(page);
  await at("grammar-hub").waitFor();
  await page.waitForLoadState("networkidle");
  ok(new URL(page.url()).pathname === PAGE, `${who} ${width}: dari menu melihat halaman penjelasannya dulu`);
  const button = async (label) => ok((await at("grammar-enter").allInnerTexts()).join() === [label, label].join(), `${who} ${width}: kedua tombolnya "${label}"`);
  await button(labels[0]);
  await at("grammar-enter").first().click();
  await page.waitForURL((u) => u.pathname === `${PAGE}/learn`);
  await at("virtual-classroom").waitFor();
  await page.waitForLoadState("networkidle");
  ok(true, `${who} ${width}: tombolnya langsung membuka ruang kelas`);
  await at("class-back").first().click();
  await page.waitForURL(B + PAGE);
  await at("grammar-hub").waitFor();
  ok(true, `${who} ${width}: Kembali pulang ke halaman penjelasan`);
  await page.getByText(labels[1]).first().waitFor();
  await button(labels[1]);
  await page.goto(`${B}${PAGE}?level=3`);
  await page.waitForURL((u) => u.pathname === `${PAGE}/learn` && u.searchParams.get("level") === "3");
  ok(true, `${who} ${width}: tautan ke satu level tetap langsung ke ruangnya`);
  await ctx.close();
};
const student = async () => {
  const { ctx } = await open("daftar");
  await post(ctx, "auth/register", { email: `grammar-${Date.now()}@example.com`, password: "Password123", display_name: "Uji Grammar" });
  const r = await post(ctx, "programs/enroll", { program: "jlpt", full_name: "Uji Grammar", target_level: "N4", password: "Password123" });
  await ctx.close();
  await enter("siswa", JSON.stringify(r).match(/MNB-\d+-\d+/)[0], "Password123", 1440, [LABEL.start, LABEL.resume]);
};

/** Jeda saat lembarnya terbuka rata, bukan saat sedang dibalik. */
const flat = async (book) => {
  await book.locator("button").click();
  while (await book.locator(".gb-back").count()) {
    await book.locator("button").click();
    await book.locator(".gb-back").waitFor({ state: "detached" });
    await book.locator("button").click();
  }
};
const look = async (lang) => {
  const { page, at, ctx } = await open(`rapi ${lang}`, 1440, lang);
  for (const width of [1920, 1440, 1100, 1024, 821, 390, 360]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto(B + PAGE);
    await at("grammar-hub").waitFor();
    await flat(at("grammar-pattern-book"));
    const top = await page.evaluate(messy, ".gx-hero");
    ok(!top.length, `${lang} ${width} buku kumpulan pola rapi ${top.join(" | ")}`);
    for (const week of ["3-15", "1-14", "4-1"]) {
      await at(`grammar-week-${week}`).click();
      const m = await page.evaluate(messy, ".gx");
      ok(!m.length, `${lang} ${width} minggu ${week} rapi ${m.join(" | ")}`);
    }
    const line = await page.evaluate(() => {
      const left = (s) => { const e = document.querySelector(s), c = getComputedStyle(e); return Math.round(e.getBoundingClientRect().left + parseFloat(c.paddingLeft)); };
      return [left(".lp-header-row"), left(".gx-row"), left(".gx .mcl-crumbs")];
    });
    ok(line[1] === line[2] && (width < 800 || Math.abs(line[0] - line[1]) <= 1), `${lang} ${width}: sejajar dengan panel atas (${line})`);
    if (OUT && ([1440, 390].includes(width) || lang === "id")) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      await page.screenshot({ path: `${OUT}/grammar-${lang}-${width}.png`, fullPage: true });
    }
  }
  await ctx.close();
};

// PART=isi hanya isi dan jalur masuknya, PART=rapi hanya ukuran layar
if (PART !== "rapi") await Promise.all([content(), noProgram(), student(), enter("official", process.env.E2E_EMAIL || "demo@example.com", process.env.E2E_PASSWORD || "DemoPass123!", 360, [LABEL.program, LABEL.program])]);
if (PART !== "isi") await Promise.all(["id", "en", "ja"].map(look));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
