// E2E halaman lama yang dihapus (user 2026-12-22): Learning Center (/practice) Kanji Library (/library/kanji),
// dan Vocabulary Library (/library/vocabulary, diganti Vocabulary Master Class 2026-12-25).
// Halaman daftar Course (/course) dihapus 2026-12-25, diganti daftar program di beranda (docs/119).
// Study Planner, Analitik Belajar, Media Library, Pilih Program, Content Studio, Kosakata & Kanji, Choukai Learning, dan
// Paket Listening JLPT dihapus 2026-12-26.
// Alamat lama dialihkan (tidak 404), tidak ada tautan ke sana, dan fungsinya ada di tempat baru: Review/Acak/Bookmark
// lewat /practice/start, menulis di Kanji Learning, flashcard di /kanji/flashcard, pencarian + favorit di Kanji Hub.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const login = await page.request.post(`${B}/api/v1/auth/login`, {
  data: { email: process.env.E2E_EMAIL || "demo@example.com", password: process.env.E2E_PASSWORD || "DemoPass123!" },
});
ok(login.ok(), "login");

// Pengalihan alamat lama
const REDIRECTS = [
  ["/course", "/#program"],
  ["/planner", "/my-learning"],
  ["/analytics", "/my-learning"],
  ["/media", "/"],
  ["/resources/media-library", "/"],
  ["/program", "/#program"],
  ["/resources/content-studio", "/course/add-material"],
  ["/cards", "/vocabulary/flashcard"],
  ["/cards/study", "/vocabulary/flashcard"],
  ["/cards/study?kind=kanji", "/kanji/flashcard"],
  ["/practice/choukai/learning", "/practice/choukai"],
  ["/practice/choukai/learning?material=abc", "/practice/choukai/learning/class?material=abc"],
  ["/course/jlpt/choukai", "/practice/choukai"],
  ["/practice", "/#program"],
  ["/practice?level=1", "/?level=1#program"],
  ["/practice/materials", "/#program"],
  ["/mock-exam", "/exam?type=jlpt"],
  ["/practice?mode=exam&level=2", "/exam?mode=exam&level=2"],
  ["/practice?mode=review&count=10", "/practice/start?mode=review&count=10"],
  ["/library/kanji", "/kanji/learn?tab=material"],
  ["/library/kanji?level=3", "/kanji/learn?tab=material&level=3"],
  [`/library/kanji?kanji=${encodeURIComponent("森")}`, `/kanji/learn?kanji=${encodeURIComponent("森")}`],
  [`/library/kanji?q=${encodeURIComponent("森")}`, "/kanji/learn?tab=material"],
  ["/library/kanji?view=writing&level=4", "/kanji/learn?tab=practice&drill=writing"],
  ["/kanji/practice", "/exam/study?exam=jlpt&class=kanji"],
  ["/kanji/practice?level=3", "/exam/study?exam=jlpt&class=kanji&level=3"],
  ["/grammar/practice", "/exam/study?exam=jlpt&class=grammar"],
  ["/library/vocabulary", "/vocabulary/learn?tab=material"],
  [`/library/vocabulary?word=${encodeURIComponent("電車")}`, `/vocabulary/learn?tab=material&word=${encodeURIComponent("電車")}`],
  ["/library/vocabulary?tab=my&view=found", "/vocabulary/learn?tab=material&list=found"],
  ["/library/vocabulary?tab=study", "/vocabulary/learn?tab=practice&drill=flashcard"],
  ["/library/vocabulary?tab=jlpt&level=3", "/vocabulary/learn?level=3"],
  ["/grammar/practice?level=jft", "/exam/study?exam=jft&class=grammar"],
  ["/course/jlpt?level=2", "/exam?type=prep&level=2#pilih"],
  ...[5, 4, 3, 2, 1].map((l) => [`/course/jlpt/n${l}`, `/exam?type=prep&level=${l}#pilih`]),
];
for (const [from, to] of REDIRECTS) {
  const r = await page.request.get(`${B}${from}`, { maxRedirects: 0 });
  const loc = new URL(r.headers().location ?? "/", B);
  const want = new URL(to, B);
  ok(r.status() === 307 && loc.pathname === want.pathname && loc.hash === want.hash && [...want.searchParams].every(([a, b]) => loc.searchParams.get(a) === b), `${decodeURIComponent(from)} -> ${decodeURIComponent(loc.pathname + loc.search + loc.hash)}`);
}

// Tidak ada tautan ke halaman lama
const old = () => page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => /^\/(planner|analytics|media|resources\/media-library|program|resources\/content-studio|cards|cards\/study|practice\/choukai\/learning|course\/jlpt\/choukai|course|course\/jlpt\/n[1-5]|practice|library\/kanji|library\/vocabulary|kanji\/practice|grammar\/practice)\/?([?#]|$)/.test(h)));
for (const p of ["/", "/course/jlpt", "/my-learning", "/vocabulary/flashcard", "/kanji/flashcard", "/course/jft", "/course/jft/kanji", "/course/introduce-to-japanese", "/course/introduce-to-japanese/class", "/kanji", "/kanji/learn?module=1", "/grammar", "/grammar/learn", "/practice/reading", "/practice/choukai", "/practice/choukai/learning", "/exam", "/exam?type=prep&level=3", "/mock-exam", "/planner", "/analytics", "/cards", "/vocabulary", "/vocabulary/learn", "/library/kanji/日"]) {
  const r = await page.goto(`${B}${p}`);
  await page.waitForTimeout(900);
  const found = await old();
  ok(r.status() < 400 && found.length === 0, `${p} tanpa tautan lama ${found.join(" ")}`);
}

// Daftar Course diganti daftar program di beranda, halaman program di bawahnya tetap terbuka
await page.goto(`${B}/course`);
ok(new URL(page.url()).hash === "#program" && (await page.locator("#program").isVisible()), "/course membuka daftar program di beranda");
await page.goto(`${B}/course/jft/grammar?view=dashboard`);
await page.locator(".mcl-crumb-list a").first().click();
await page.waitForURL(/\/#program$/);
await page.waitForFunction(() => Math.abs(document.querySelector("#program").getBoundingClientRect().top) < 300);
ok(true, "breadcrumb Program menuju daftar program");

// Latihan cepat dari Smart Exam Room (jenis Kuis)
await page.goto(`${B}/exam?tab=mock&type=quiz`);
await page.getByTestId("info-0").click(); // Gambaran Ujian (docs/225)
for (const m of ["review", "random", "bookmark"]) ok(await page.getByTestId(`exam-quick-${m}`).waitFor().then(() => true), `Smart Exam Room: tombol ${m}`);
if (OUT) await page.screenshot({ path: `${OUT}/exam.png` });
const before = (await (await page.request.get(`${B}/api/v1/practice/sessions?limit=100`)).json()).length;
await page.getByTestId("exam-quick-random").click();
await page.waitForURL(/\/practice\/session\//);
const after = (await (await page.request.get(`${B}/api/v1/practice/sessions?limit=100`)).json()).length;
ok(after === Math.min(100, before + 1), "Acak membuat tepat satu sesi dan membukanya");
await page.goBack();
ok(new URL(page.url()).pathname === "/exam", "tombol kembali tidak membuat sesi baru");
const av = await (await page.request.get(`${B}/api/v1/practice/availability`)).json();
if (av.bookmarked === 0) {
  await page.goto(`${B}/practice/start?mode=bookmark`);
  ok(await page.getByTestId("practice-start-empty").waitFor().then(() => true), "tanpa bookmark: pesan jujur");
  if (OUT) await page.screenshot({ path: `${OUT}/start-empty.png` });
}

await page.goto(`${B}/library/kanji?kanji=${encodeURIComponent("森")}`);
await page.locator("[data-testid=virtual-classroom] h1, [data-testid=virtual-classroom] h2, [data-testid=virtual-classroom] [lang=ja]", { hasText: "森" }).first().waitFor();
ok(true, "tautan lama satu kanji membuka kanji itu");
const outside = (await (await page.request.get(`${B}/api/v1/kanji-library/kanji?level=0&page_size=1`)).json()).items[0].character;
await page.goto(`${B}/kanji/learn?char=${encodeURIComponent(outside)}`);
await page.waitForURL(`**/library/kanji/${encodeURIComponent(outside)}`);
ok(true, `kanji di luar daftar (${outside}) membuka halaman detail`);

// Kanji: menulis di Kanji Learning, flashcard di /kanji/flashcard, pencarian + favorit di tab Materi
await page.goto(`${B}/library/kanji?view=writing&level=5`);
await page.waitForSelector("[data-testid=practice-setup-writing]");
ok(true, "tautan lama latihan menulis membuka Kanji Learning");
ok((await page.getByTestId("kanji-drill-flashcard").count()) === 0, "flashcard lama sudah tidak ada di tab Latihan");
if (OUT) await page.screenshot({ path: `${OUT}/drill.png` });
await page.getByTestId("kanji-drill-quiz").click();
await page.waitForSelector("[data-testid=practice-setup-quiz]");
ok(true, "menulis dan kuis di tab Latihan");
for (const old of ["/library/kanji?view=flashcard", "/kanji/learn?tab=practice&drill=flashcard&module=1"]) {
  await page.goto(`${B}${old}`);
  await page.getByTestId("flashcard-start").waitFor();
  ok(new URL(page.url()).pathname === "/kanji/flashcard", `${old} dialihkan ke Kanji Flashcard`);
}
const bm = (v) => page.request.post(`${B}/api/v1/kanji-library/kanji/${encodeURIComponent("森")}/bookmark`, { data: { bookmarked: v } });
await bm(true);
await page.goto(`${B}/kanji/learn?tab=material`);
await page.locator("[data-testid=kanji-find-item]", { hasText: "森" }).waitFor();
ok(true, "kanji favorit tampil di tab Materi");
if (OUT) await page.getByTestId("kanji-finder").screenshot({ path: `${OUT}/finder.png` });
await page.getByTestId("kanji-find-input").fill("ひるがえ");
await page.locator("[data-testid=kanji-find-item]", { hasText: "翻" }).first().waitFor();
ok(true, "pencarian lewat bacaan");
await bm(false);

// Ponsel: tanpa geser samping
await page.setViewportSize({ width: 390, height: 844 });
for (const p of ["/exam", "/kanji/flashcard", "/practice/start?mode=bookmark"]) {
  await page.goto(`${B}${p}`);
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `390px ${p} tanpa geser samping`);
  if (OUT) await page.screenshot({ path: `${OUT}/m-${p.split("?")[0].replaceAll("/", "_")}.png` });
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
