// E2E halaman Persiapan & Simulasi Ujian JLPT (docs/209): buku ujian N5 sampai N1 yang dibalik dan bisa dijeda, susunan ujian per level,
// dua syarat lulus, urutan belajar yang menautkan ke kelas yang sudah ada, hasil simulasi milik siswa atau contoh yang ditandai, tujuan,
// tiga bahasa, dan kerapiannya dari 1920 sampai 360 px. API ditiru, jadi cukup server Next. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
import { messy } from "./messy.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const PAGE = "/course/jlpt";
const { OUT, PART } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const USER = { id: "3f2b8c1e-0000-4000-8000-000000000001", email: "siswa@example.com", display_name: "Siswa", role: "learner", is_demo: false, created_at: "2026-12-01T00:00:00Z", settings: null };
/** Satu simulasi N4 yang selesai: membaca paling lemah, mendengar belum diuji. */
const DONE = {
  id: "11111111-0000-4000-8000-000000000001", kind: "practice", mode: "mock", status: "submitted", started_at: "2026-12-20T02:00:00Z", submitted_at: "2026-12-20T04:00:00Z",
  time_limit_seconds: 6900, total_questions: 40, answered: 40, correct_count: 25, title: "Simulasi N4", level: 4, source: null,
  estimated_result: { sections: [], max_per_section: 60, official_pass_total: 90, official_sectional_min: 19, listening_tested: false, disclaimer: "", level: 4, total_estimate: 80, total_max: 180, pass_total: 90, verdict: "fail" },
};
const FULL = {
  ...DONE, instant_feedback: false, remaining_seconds: null, config: {}, items: [],
  breakdown: [["vocabulary", 10, 8], ["kanji", 10, 7], ["grammar", 10, 7], ["reading", 10, 3]].map(([category, total, correct]) => ({ category, section: null, total, correct, answered: total })),
};

const browser = await chromium.launch();
const errors = [];
const open = async (name, { width = 1440, lang = "id", done = false, reduced = false, target = 3 } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 780 : 900 }, locale: "id-ID", hasTouch: width < 800, reducedMotion: reduced ? "reduce" : "no-preference" });
  await ctx.addCookies([{ name: "jlpt_session", value: "1", url: B }]);
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), lang);
  await ctx.route("**/api/v1/**", (r) => {
    const path = new URL(r.request().url()).pathname.replace("/api/v1", "");
    if (path === "/users/me") return r.fulfill({ json: USER });
    if (path === "/student-portal/me") return r.fulfill({ json: { enrolled: true, signed_in: true, access: true, student: null } });
    if (path === "/jlpt/overview" && target) return r.fulfill({ json: { level: target } });
    if (path === "/practice/sessions") return r.fulfill({ json: done ? [DONE] : [] });
    if (path === `/practice/sessions/${DONE.id}`) return r.fulfill({ json: FULL });
    return r.fulfill({ status: 404, json: { detail: "-" } });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
  await page.goto(B + PAGE);
  await page.getByTestId("jlpt-hub").waitFor();
  await page.waitForFunction((l) => document.documentElement.lang === l, lang); // bahasa dari perangkat dipasang sesudah halaman tampil
  if (target) await page.locator(`[data-testid=jlpt-hub][data-level="${target}"]`).waitFor();
  return { ctx, page, at: (id) => page.locator(`[data-testid="${id}"]:visible`) };
};

/** Lembar yang terbuka rata, bukan yang sedang dibalik. */
const heads = (page) => page.locator(".jl-book .ix-open > .jl-page .jl-head").allInnerTexts().then((x) => x.map((t) => t.replace(/\s+/g, " ")).join(" | "));
const book = async () => {
  const { ctx, page, at } = await open("buku");
  for (const n of [5, 4, 3, 2, 1, 5]) {
    await page.locator(`[data-testid=jlpt-exam-book][data-level="${n}"][data-turning=false]`).waitFor();
    ok((await heads(page)) === `言語知識 N${n} 問題用紙 | 言語知識 N${n} 解答用紙`, `lembar N${n}: kertas soal di kiri, lembar jawaban di kanan`);
    const low = await page.locator(".jl-book .ix-open > .jl-page").evaluateAll((x) => x.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length);
    ok(!low, `lembar N${n}: isinya muat di halamannya`);
    const marks = await page.locator(".jl-book .ix-open > .is-right .jl-marks").evaluate((x) => [...x.querySelectorAll("li")].slice(0, 4).map((li) => [...li.querySelectorAll("i")].findIndex((i) => i.classList.contains("is-on")) + 1).join(""));
    const right = await page.locator(".jl-book .ix-open > .is-left .jl-ask").evaluateAll((x) => x.map((q) => [...q.querySelectorAll("li i")].findIndex((i) => i.classList.contains("is-on")) + 1).join(""));
    ok(marks === `${right}0` && right.length === 3, `lembar N${n}: tiga jawaban dihitamkan di nomor yang sama (${marks})`);
  }
  await at("jlpt-exam-book").locator("button").click();
  await page.waitForTimeout(8000);
  ok((await heads(page)).includes("N5"), "dijeda: lembarnya tidak dibalik");
  const gap = await page.locator(".jl-book .ix-open").evaluate((x) => Math.round(innerWidth - x.getBoundingClientRect().right));
  ok(gap === 76, `tepi buku 2 cm dari kanan layar (${gap}px)`);
  await ctx.close();
};
const still = async () => {
  const { ctx, page } = await open("gerakan dikurangi", { reduced: true });
  await page.waitForTimeout(8000);
  ok((await heads(page)).includes("N5"), "gerakan dikurangi: buku diam di lembar pertama");
  await ctx.close();
};
const phone = async () => {
  const { ctx, page } = await open("ponsel", { width: 390 });
  ok((await page.locator(".jl-book .jl-page:visible").count()) === 1 && (await heads(page)).startsWith("言語知識 N5 問題用紙"), "ponsel: kertas soalnya saja");
  await page.locator('[data-testid=jlpt-exam-book][data-level="4"][data-turning=false]').waitFor();
  ok((await page.locator(".jl-book .jl-page:visible .jl-head").innerText()).includes("N4"), "ponsel: kertasnya berganti level");
  ok((await page.locator(".jl-tabs button:visible").count()) === 3 && (await page.locator(".jl-papers > div:visible").count()) === 1, "ponsel: satu kertas ujian, dipilih lewat tiga tombol");
  await page.locator(".jl-tabs button").nth(2).click();
  ok((await page.locator(".jl-papers > div:visible h3").innerText()) === "聴解", "ponsel: tombol membuka kertas mendengar");
  await ctx.close();
};

const SUM = { 5: [90, 67], 4: [115, 85], 3: [140, 101], 2: [155, 101], 1: [165, 96] };
const content = async () => {
  const { ctx, page, at } = await open("isi");
  ok((await page.locator("h1:visible").innerText()).replace(/\s+/g, " ") === "Siapkan bagiannya, lalu rasakan ujiannya.", "satu judul");
  ok((await page.locator(".gx-hero").evaluate((n) => getComputedStyle(n).backgroundColor)) === "rgb(255, 212, 94)", "warna kuning beranda");
  ok(!(await page.locator("[data-testid=exam-room], video, .jh-levels, [data-testid=jlpt-modules]").count()), "halaman lama, video, dan bagian pilih level tidak ada lagi");
  ok(!(await page.getByText("Level mana yang kamu tuju?").count()), "bagian \"Level mana yang kamu tuju?\" dihapus");
  ok((await at("jlpt-start").getAttribute("href")) === "#urutan" && (await at("jlpt-see").getAttribute("href")) === "#simulasi", "dua tombol atas menuju urutan belajar dan simulasi");
  ok((await page.locator("#susunan h2").innerText()).includes("N3"), "level awal = level target siswa");
  for (const lv of [5, 4, 3, 2, 1]) {
    await page.locator("#susunan").getByTestId(`jlpt-level-${lv}`).click();
    const [minutes, sum] = SUM[lv];
    ok((await page.locator("#susunan h2").innerText()) === `Ujian N${lv} berlangsung ${minutes} menit`, `N${lv}: ${minutes} menit`);
    const counts = await at("jlpt-papers").locator(".jl-papers li > i").allInnerTexts();
    ok(counts.reduce((a, t) => a + parseInt(t, 10), 0) === sum, `N${lv}: ${sum} soal di ${await page.locator(".jl-papers > div").count()} kertas`);
    ok((await at("jlpt-order").locator(".jl-n b").allInnerTexts()).reduce((a, t) => a + +t, 0) === sum && (await page.locator("#urutan h2").innerText()).endsWith(`N${lv}`), `N${lv}: urutan belajar ikut berganti dan jumlahnya sama`);
    ok((await at("jlpt-exam").getAttribute("href")).includes(`level=${lv}`) && (await at("jlpt-exam").innerText()) === `Mulai simulasi N${lv}`, `N${lv}: tombol simulasi membuka kartu ujian level itu`);
    ok((await at("jlpt-pass").locator("input").count()) === (lv > 3 ? 2 : 3), `N${lv}: ${lv > 3 ? "dua" : "tiga"} bagian nilai`);
  }
  await page.locator("#urutan").getByTestId("jlpt-level-3").click();
  const classes = await at("jlpt-order").locator("[data-testid^=jlpt-class-]").evaluateAll((e) => e.map((x) => x.getAttribute("href").split("?")[0]));
  ok(classes.join() === "/vocabulary/learn,/kanji/learn,/grammar/learn,/practice/reading/class,/practice/choukai/learning/class", `lima kelas yang sudah ada, kata dulu (${classes})`);
  const drills = await at("jlpt-order").locator("[data-testid^=jlpt-drill-]").evaluateAll((e) => e.map((x) => x.getAttribute("href")));
  ok(drills.every((h) => h.startsWith("/exam?type=prep") && h.includes("level=3")), "latihan soal membuka kartu Persiapan level itu");
  // Syarat lulus N3: total 105 cukup, tetapi membaca 18 di bawah 19
  ok((await at("jlpt-total").innerText()) === "105" && (await at("jlpt-verdict").innerText()).includes("Belum lulus") && (await at("jlpt-verdict").innerText()).includes("Membaca"), "total cukup tetapi satu bagian di bawah batas = belum lulus");
  await at("jlpt-score-reading").fill("19");
  ok((await at("jlpt-verdict").locator("b").innerText()) === "Lulus", "bagian itu melewati batas = lulus");
  await at("jlpt-score-words").fill("19");
  ok((await at("jlpt-verdict").innerText()).includes("Totalnya kurang 15"), "semua bagian lewat tetapi total kurang = belum lulus");
  ok((await at("jlpt-example").innerText()) === "Contoh hasil" && !(await at("jlpt-score").count()), "belum ada simulasi: contoh ditandai contoh");
  ok((await at("jlpt-steps").locator("li").count()) === 2, "contoh: dua langkah, tanpa tautan ke simulasi yang tidak ada");
  await at("jlpt-goal-live").click();
  ok((await at("jlpt-promise").innerText()) === "Aku belajar untuk tinggal di Jepang. Langkah berikutnya, N3.", "kalimat mengikuti tujuan dan level");
  await page.reload();
  await page.getByText("Aku belajar untuk tinggal di Jepang.").waitFor();
  ok(true, "tujuan diingat di perangkat");
  ok((await page.locator(".gx-in").count()) === 1, "satu papan hijau");
  await ctx.close();
};
const fallback = async () => {
  const { ctx, page } = await open("tanpa target", { target: 0 });
  ok((await page.locator("#susunan h2").innerText()).includes("N5"), "level target gagal dimuat: halaman tetap tampil di N5");
  await ctx.close();
};
const result = async () => {
  const { ctx, at } = await open("hasil", { done: true });
  await at("jlpt-score").waitFor();
  ok((await at("jlpt-score").innerText()).includes("N4") && !(await at("jlpt-example").count()), "hasil simulasi milik siswa, tanpa tanda contoh");
  const pct = [];
  for (const k of ["vocabulary", "kanji", "grammar", "reading", "listening"]) pct.push(await at(`jlpt-bar-${k}`).locator(":scope > b").innerText());
  ok(pct.join() === "80%,70%,70%,30%,–", `persentase per bagian dari jawabannya, yang belum diuji tanpa angka (${pct})`);
  const links = await at("jlpt-steps").locator("a").evaluateAll((e) => e.map((x) => x.getAttribute("href")));
  ok(links[0] === `/mock-exam/session/${DONE.id}` && links[1].includes("category=reading") && links[1].includes("level=4") && links[2].includes("level=4"), `langkahnya dari bagian terlemah di level simulasinya (${links.join(" ")})`);
  await ctx.close();
};

const look = async (lang) => {
  const { ctx, page, at } = await open(`rapi ${lang}`, { lang });
  for (const width of [1920, 1440, 1100, 1024, 821, 390, 360]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto(B + PAGE);
    await at("jlpt-hub").waitFor();
    await page.waitForFunction((l) => document.documentElement.lang === l, lang);
    await page.locator("[data-testid=jlpt-exam-book][data-turning=false]").waitFor();
    await at("jlpt-exam-book").locator("button").click();
    for (const lv of [5, 3, 1]) {
      await page.locator("#susunan").getByTestId(`jlpt-level-${lv}`).click();
      const m = await page.evaluate(messy, ".jl");
      ok(!m.length, `${lang} ${width} N${lv} rapi ${m.join(" | ")}`);
    }
    const line = await page.evaluate(() => [".lp-header-row", ".jl .gx-row", ".jl .mcl-crumbs"].map((s) => { const e = document.querySelector(s); return Math.round(e.getBoundingClientRect().left + parseFloat(getComputedStyle(e).paddingLeft)); }));
    ok(line[1] === line[2] && (width < 800 || Math.abs(line[0] - line[1]) <= 1), `${lang} ${width}: sejajar dengan panel atas (${line})`);
    if (OUT && [1440, 390].includes(width)) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      await page.screenshot({ path: `${OUT}/jlpt-${lang}-${width}.png`, fullPage: true });
    }
  }
  await ctx.close();
};

// PART=isi hanya isi dan bukunya, PART=rapi hanya ukuran layar
if (PART !== "rapi") await Promise.all([book(), still(), phone(), content(), fallback(), result()]);
if (PART !== "isi") await Promise.all(["id", "en", "ja"].map(look));
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
