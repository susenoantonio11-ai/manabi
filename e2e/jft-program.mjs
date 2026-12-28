// E2E halaman Persiapan & Simulasi Ujian JFT (docs/197): buku ujian empat lembar yang dibalik dan bisa dijeda, garis nilai tiga level,
// satu soal per bagian ujian, peta 60 pertemuan, hasil simulasi milik siswa atau contoh yang ditandai, kalimat di tempat kerja,
// tiga bahasa, dan kerapiannya dari 1920 sampai 360 px. API ditiru, jadi cukup server Next. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = "/course/jft";
const { OUT, PART } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const USER = { id: "3f2b8c1e-0000-4000-8000-000000000001", email: "siswa@example.com", display_name: "Siswa", role: "learner", is_demo: false, created_at: "2026-12-01T00:00:00Z", settings: null };
/** Satu simulasi JFT yang selesai: mendengar paling lemah, membaca belum diuji. */
const DONE = {
  id: "11111111-0000-4000-8000-000000000001", kind: "practice", mode: "exam", status: "submitted", started_at: "2026-12-20T02:00:00Z", submitted_at: "2026-12-20T03:00:00Z",
  time_limit_seconds: 3600, total_questions: 40, answered: 40, correct_count: 25, title: "Simulasi JFT", estimated_result: null, level: null, source: "jft",
};
const FULL = {
  ...DONE, instant_feedback: false, remaining_seconds: null, config: {}, items: [],
  breakdown: [["vocabulary", 10, 8], ["kanji", 10, 7], ["grammar", 10, 7], ["listening", 10, 3]].map(([category, total, correct]) => ({ category, section: null, total, correct, answered: total })),
};

const browser = await chromium.launch();
const errors = [];
const open = async (name, { width = 1440, lang = "id", done = false, reduced = false } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 780 : 900 }, locale: "id-ID", hasTouch: width < 800, reducedMotion: reduced ? "reduce" : "no-preference" });
  await ctx.addCookies([{ name: "jlpt_session", value: "1", url: B }]);
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  await ctx.route("**/api/v1/**", (r) => {
    const path = new URL(r.request().url()).pathname.replace("/api/v1", "");
    if (path === "/users/me") return r.fulfill({ json: USER });
    if (path === "/student-portal/me") return r.fulfill({ json: { enrolled: true, signed_in: true, access: true, student: null } });
    if (path === "/practice/sessions") return r.fulfill({ json: done ? [DONE] : [] });
    if (path === `/practice/sessions/${DONE.id}`) return r.fulfill({ json: FULL });
    return r.fulfill({ status: 404, json: { detail: "-" } });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
  await page.goto(B + PAGE);
  await page.getByTestId("jft-hub").waitFor();
  await page.waitForFunction((l) => document.documentElement.lang === l, lang); // bahasa dari perangkat dipasang sesudah halaman tampil
  return { ctx, page, at: (id) => page.locator(`[data-testid="${id}"]:visible`) };
};

const SHEETS = ["絵と語彙 絵と語彙", "漢字 会話と表現", "聴解 聴解", "読解 読解"];
/** Lembar yang terbuka rata, bukan yang sedang dibalik. */
const heads = (page) => page.locator(".jb-wide > .jb-page .jb-head b").allInnerTexts();
const book = async () => {
  const { ctx, page, at } = await open("buku");
  const seen = [];
  for (const n of [1, 2, 3, 4, 1]) {
    await page.locator(`[data-testid=jft-exam-book][data-sheet="${n}"][data-turning=false]`).waitFor();
    seen.push((await heads(page)).join(" "));
    const low = await page.locator(".jb-wide > .jb-page").evaluateAll((x) => x.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length);
    ok(!low, `lembar ${n}: soalnya muat di halamannya`);
  }
  ok(seen.join("|") === [...SHEETS, SHEETS[0]].join("|"), `empat lembar dibalik berurutan (${seen.join(" | ")})`);
  await at("jft-exam-book").locator("button").click();
  await page.waitForTimeout(8500);
  ok((await heads(page)).join(" ") === SHEETS[0], "dijeda: lembarnya tidak dibalik");
  const gap = await page.locator(".jb .ix-open").evaluate((x) => Math.round(innerWidth - x.getBoundingClientRect().right));
  ok(gap === 76, `tepi buku 2 cm dari kanan layar (${gap}px)`);
  await ctx.close();
};
const still = async () => {
  const { ctx, page } = await open("gerakan dikurangi", { reduced: true });
  await page.waitForTimeout(8500);
  ok((await heads(page)).join(" ") === SHEETS[0], "gerakan dikurangi: buku diam di lembar pertama");
  await ctx.close();
};
const phone = async () => {
  const { ctx, page } = await open("ponsel", { width: 390 });
  const one = page.locator(".jb-one > .jb-page");
  for (const [i, head] of ["絵と語彙", "絵と語彙", "漢字", "会話と表現"].entries()) {
    await page.locator(`[data-testid=jft-exam-book][data-at="${i}"]`).waitFor();
    ok((await one.locator(".jb-head b").innerText()) === head && (await page.locator(".jb-wide").isHidden()), `ponsel: satu halaman, ${head}`);
  }
  await ctx.close();
};

const content = async () => {
  const { ctx, page, at } = await open("isi");
  ok((await page.locator("h1:visible").innerText()).replace(/\s+/g, " ") === "Lulus ujiannya, paham Jepangnya.", "satu judul");
  ok((await page.locator(".gx-hero").evaluate((n) => getComputedStyle(n).backgroundColor)) === "rgb(255, 212, 94)", "warna kuning beranda");
  ok(!(await page.locator("[data-testid=exam-room], video").count()), "video ruang ujian tidak ada lagi di halaman ini");
  ok((await at("jft-start").getAttribute("href")) === "/course/jft/book", "siswa baru: tombolnya membuka kelas buku");
  const uses = new Set();
  for (const l of ["A1", "A2.1", "A2.2"]) { await at(`jft-level-${l}`).click(); uses.add(await at("jft-level-use").innerText()); }
  ok(uses.size === 3, "tiga level dengan kegunaannya masing-masing");
  const mods = [];
  for (const [key, right] of [["words", 1], ["talk", 2], ["listening", 1], ["reading", 2]]) {
    await at(`jft-part-${key}`).click();
    const opt = at("jft-question").locator(".jp-opts button");
    await opt.nth(0).click();
    ok((await at("jft-why").innerText()).startsWith("Belum tepat"), `${key}: jawaban salah tidak dibenarkan`);
    await opt.nth(right).click();
    ok(!(await at("jft-why").innerText()).startsWith("Belum tepat") && (await at("jft-question").locator(".is-right").count()) === 1, `${key}: jawaban benar diberi alasan`);
    ok((await at("jft-listen").count()) === (key === "listening" ? 1 : 0), `${key}: tombol dengar hanya di soal mendengar`);
    mods.push(...(await at("jft-modules").locator("[data-testid]").evaluateAll((e) => e.map((x) => x.getAttribute("href").split("/").pop()))));
  }
  ok(mods.join() === "vocabulary,kanji,grammar,choukai,reading", "empat bagian membuka lima kelasnya");
  let sessions = 0;
  for (let n = 0; n < 6; n++) {
    await page.getByTestId(`jft-stage-${n}`).click();
    const links = await at("jft-sessions").locator("a").evaluateAll((e) => e.map((x) => x.getAttribute("href")));
    ok(links.every((h) => h.startsWith("/course/jft/book")), `bagian ${n}: ${links.length} pertemuan membuka kelas buku`);
    sessions += links.length;
  }
  ok(sessions === 60, "enam bagian berisi 60 pertemuan");
  ok((await at("jft-example").innerText()) === "Contoh hasil" && !(await at("jft-score").count()), "belum ada simulasi: contoh ditandai contoh");
  ok((await at("jft-steps").locator("li").count()) === 3, "tiga langkah sesudah simulasi");
  await at("jft-goal-hotel").click();
  ok((await at("jft-sentence").innerText()).includes("お部屋にご案内します"), "kalimat mengikuti tempat kerja");
  await page.reload();
  await page.getByText("「お部屋にご案内します。」").waitFor();
  ok(true, "tempat kerja diingat di perangkat");
  await ctx.close();
};
const result = async () => {
  const { ctx, at } = await open("hasil", { done: true });
  await at("jft-score").waitFor();
  ok((await at("jft-score").innerText()).includes("25") && !(await at("jft-example").count()), "hasil simulasi milik siswa, tanpa tanda contoh");
  const pct = [];
  for (const k of ["words", "talk", "listening", "reading"]) pct.push((await at(`jft-bar-${k}`).locator(":scope > b").innerText()));
  ok(pct.join() === "75%,70%,30%,–", `persentase per bagian dari jawabannya, yang belum diuji tanpa angka (${pct})`);
  const links = await at("jft-steps").locator("a").evaluateAll((e) => e.map((x) => x.getAttribute("href")));
  ok(links[0] === `/practice/session/${DONE.id}` && links[1].startsWith("/course/jft/book") && links[2].startsWith("/exam?type=jft"), `langkahnya dari bagian terlemah (${links.join(" ")})`);
  await ctx.close();
};

const look = async (lang) => {
  const { ctx, page, at } = await open(`rapi ${lang}`, { lang });
  for (const width of [1920, 1440, 1100, 1024, 821, 390, 360]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto(B + PAGE);
    await at("jft-hub").waitFor();
    await page.waitForFunction((l) => document.documentElement.lang === l, lang);
    await page.locator("[data-testid=jft-exam-book][data-turning=false]").waitFor();
    await at("jft-exam-book").locator("button").click();
    for (const key of ["words", "talk", "listening", "reading"]) {
      await at(`jft-part-${key}`).click();
      const m = await page.evaluate(messy, ".jp");
      ok(!m.length, `${lang} ${width} ${key} rapi ${m.join(" | ")}`);
    }
    const line = await page.evaluate(() => [".lp-header-row", ".jp .gx-row", ".jp .mcl-crumbs"].map((s) => { const e = document.querySelector(s); return Math.round(e.getBoundingClientRect().left + parseFloat(getComputedStyle(e).paddingLeft)); }));
    ok(line[1] === line[2] && (width < 800 || Math.abs(line[0] - line[1]) <= 1), `${lang} ${width}: sejajar dengan panel atas (${line})`);
    if (OUT && [1440, 390].includes(width)) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      await page.screenshot({ path: `${OUT}/jft-${lang}-${width}.png`, fullPage: true });
    }
  }
  await ctx.close();
};

// PART=isi hanya isi dan bukunya, PART=rapi hanya ukuran layar
if (PART !== "rapi") await Promise.all([book(), still(), phone(), content(), result()]);
if (PART !== "isi") await Promise.all(["id", "en", "ja"].map(look));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
