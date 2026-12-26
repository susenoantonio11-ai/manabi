// E2E panel menu atas (docs/138): urutan Program, isi Fitur, tujuan tautan, nama Daily Conversation Class, dan header yang tidak
// bertumpuk atau meluber di tiga bahasa. Jawaban API ditiru, jadi tidak butuh akun dan tidak mengubah data.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const PROGRAM = [["Introduce to Japanese", "/course/introduce-to-japanese"], ["Vocabulary Master Class", "/vocabulary"], ["Kanji Master Class", "/kanji"], ["Grammar Master Class", "/grammar"], ["Reading Master Class", "/practice/reading"], ["Daily Conversation Class", "/practice/choukai"]];
const FEATURES = ["/#jam1", "/exam", "/practice/reading/library", "/kanji/learn?tab=practice&drill=flashcard", "/vocabulary/learn?tab=practice&drill=flashcard", "/tutor"];
const USER = { id: "3f2b8c1e-0000-4000-8000-000000000001", email: "siswa@example.com", display_name: "Oki", role: "learner", is_demo: false, created_at: "2026-12-01T00:00:00Z", settings: null };

const browser = await chromium.launch();
const errors = [];
const open = async (width, { locale = "id", login = true, path = "/" } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  if (login) await ctx.addCookies([{ name: "jlpt_session", value: "1", url: B }]);
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${path} ${e}`));
  await p.route("**/api/v1/**", (r) => {
    const url = r.request().url();
    if (login && url.endsWith("/users/me")) return r.fulfill({ json: USER });
    if (login && url.endsWith("/programs/enrollments")) return r.fulfill({ json: { enrollments: [{ id: "e1", program: "kanji", level: null, status: "active", price_idr: null, package_id: null, activated_at: null, expires_at: new Date(Date.now() + 5 * 864e5).toISOString(), created_at: "2026-12-01T00:00:00Z" }], student: null, has_active: true } });
    if (login && url.endsWith("/cards/stats")) return r.fulfill({ json: { vocabulary: 9, kanji: 9, due_now: 7, new: 0, reviewed_today: 0 } });
    if (login && url.endsWith("/student-portal/me")) return r.fulfill({ json: { enrolled: true, signed_in: true, access: true, student: null } });
    return r.fulfill({ status: login ? 404 : 401, json: { detail: "-" } });
  });
  await p.goto(`${B}${path}`);
  await p.getByTestId("lp-header").waitFor();
  await p.getByTestId(login ? "lp-profile" : "lp-register").waitFor();
  await p.evaluate(() => document.fonts.ready);
  return p;
};
const links = (loc) => loc.evaluateAll((a) => a.map((e) => [e.querySelector("b").firstChild.data + (e.querySelector("b").childNodes[1]?.data ?? ""), e.getAttribute("href")]));

const p = await open(1440);
ok((await p.locator(".lp-nav-item").allInnerTexts()).map((t) => t.trim()).join() === "Beranda,Program,Fitur,Tsunagu", "empat menu, tanpa Simulasi Ujian");
await p.locator(".lp-nav-item", { hasText: "Program" }).click();
const program = await links(p.locator("[data-testid=lp-panel-program] a"));
ok(JSON.stringify(program) === JSON.stringify(PROGRAM.map(([n, h], i) => [`${i + 1}. ${n}`, h])), "urutan Program 1 sampai 6");
await p.locator(".lp-nav-item", { hasText: "Fitur" }).click();
const features = await links(p.locator("[data-testid=lp-panel-features] a"));
ok(features.map((f) => f[1]).join() === FEATURES.join(), "enam Fitur, yang lama tidak ada");
await p.getByTestId("lp-menu-classroom").click();
await p.waitForFunction(() => location.hash === "#jam1" && Math.abs(document.querySelector("#jam1").getBoundingClientRect().top) < 200);
ok(true, "Smart Classroom membuka pelajarannya di beranda");
await p.getByTestId("lp-bell").click();
const notices = await p.getByTestId("lp-notices").innerText();
ok(notices.includes("7 kartu perlu diulang hari ini") && notices.includes("Kanji Master Class aktif sampai"), "lonceng memuat kartu ulangan dan masa aktif");
ok((await p.getByTestId("lp-bell").innerText()) === "2", "angka lonceng sama dengan isinya");
ok((await p.locator(".hm-skills").innerText()).includes("Daily Conversation Class"), "nama baru di beranda");
await p.getByTestId("lp-search-field").fill("JLPT");
ok((await p.locator(".lp-search a").getAttribute("href")) === "/course/jlpt", "program ujian tetap bisa dicari");
await p.context().close();

const visit = async (path, menu) => {
  const q = await open(1440, { path });
  ok(new URL(q.url()).pathname === path, `${path} terbuka`);
  ok((await q.locator(".lp-nav-item.is-active").innerText()).trim() === menu, `${path} menandai menu ${menu}`);
  if (path === "/practice/choukai") ok((await q.locator("#cm-title").innerText()).replace(/\s+/g, " ") === "Daily Conversation Class" && (await q.title()).startsWith("Daily Conversation Class"), "judul halaman Daily Conversation Class");
  await q.context().close();
};
await Promise.all(PROGRAM.map(([, path]) => visit(path, "Program")));
await Promise.all(FEATURES.filter((x) => !/[#?]/.test(x)).map((path) => visit(path, "Fitur")));

const tidy = async (locale, login, width) => {
  const q = await open(width, { locale, login });
  const bad = () => q.evaluate(() => {
    const box = [...document.querySelectorAll(".lp-logo, .lp-nav, .lp-header-actions > *")].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    const overlap = box.some((r, i) => i && r.left < box[i - 1].right - 1);
    const out = [...document.querySelectorAll(".lp-panel")].some((e) => e.getBoundingClientRect().right > innerWidth);
    return [overlap && "bertumpuk", document.documentElement.scrollWidth > innerWidth && "meluber", out && "panel keluar layar"].filter(Boolean).join();
  });
  let why = await bad();
  if (login) { await q.getByTestId("lp-bell").click(); why ||= await bad(); }
  if (width >= 1280) for (const i of [0, 1]) { await q.locator(".lp-nav button").nth(i).click(); why ||= await bad(); }
  else {
    await q.locator(".lp-menu-btn").click();
    for (const s of await q.locator("#lp-mobile-nav summary").all()) await s.click();
    why ||= await bad();
    if ((await q.locator("#lp-mobile-nav .lp-panel-link").count()) !== 12) why ||= "isi menu ponsel tidak lengkap";
  }
  ok(!why, `header rapi ${width} ${locale} ${login ? "siswa" : "tamu"} ${why}`);
  await q.context().close();
};
for (const locale of ["id", "en", "ja"]) for (const login of [true, false]) await Promise.all([1440, 1280, 1024, 390, 360].map((w) => tidy(locale, login, w)));
ok(!errors.length, `tanpa kesalahan halaman ${errors.slice(0, 3)}`);
await browser.close();
