// E2E tombol Kembali di setiap halaman dan menu Beranda di kiri Jelajahi (docs/140). Daftar halaman dibaca dari folder app, jadi
// halaman baru tanpa tombol Kembali langsung ketahuan. Jawaban API ditiru, tidak butuh akun dan tidak mengubah data.
import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const APP = new URL("../frontend/src/app/", import.meta.url).pathname;
const REDIRECT = /redirect\(|LegacyQuestionRedirect/;
const SAMPLE = { "[char]": "行", "[category]": "kanji" };
const PAGES = globSync("**/page.tsx", { cwd: APP })
  .filter((f) => f !== "page.tsx" && !f.startsWith("(auth)") && !REDIRECT.test(readFileSync(APP + f, "utf8")))
  .map((f) => "/" + f.replace(/\/page\.tsx$/, "").replace(/\([^/]+\)\//g, "").replace(/\[\w+\]/g, (x) => SAMPLE[x] ?? "uji"))
  .sort();
const USER = { id: "3f2b8c1e-0000-4000-8000-000000000001", email: "guru@example.com", display_name: "Oki", role: "admin", is_demo: false, created_at: "2026-12-01T00:00:00Z", settings: null };

const browser = await chromium.launch();
const context = async (width, { login = true, locale = "id", role = "admin", access = true } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  if (login) await ctx.addCookies([{ name: "jlpt_session", value: "1", url: B }]);
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  await ctx.route("**/api/v1/**", (r) => {
    const url = r.request().url();
    if (login && url.endsWith("/users/me")) return r.fulfill({ json: { ...USER, role } });
    if (login && url.endsWith("/student-portal/me")) return r.fulfill({ json: { enrolled: true, signed_in: access, access, student: null } });
    return r.fulfill({ status: login ? 404 : 401, json: { detail: "-" } });
  });
  return ctx;
};
const back = (p) => p.getByTestId("class-back").filter({ visible: true });

const failed = [];
const check = async (ctx, path, width, note = "") => {
  const p = await ctx.newPage();
  try {
    await p.goto(B + path);
    await back(p).first().waitFor({ timeout: 15000 });
    await p.waitForTimeout(700);
    const n = await back(p).count();
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const left = await back(p).first().evaluate((e) => Math.round(e.getBoundingClientRect().left));
    const want = await p.locator(".lp-header .lp-logo").evaluate((e) => Math.round(e.getBoundingClientRect().left));
    const h = await back(p).first().evaluate((e) => Math.round(e.getBoundingClientRect().height));
    if (n !== 1) failed.push(`${path} ${width}${note}: ${n} tombol Kembali`);
    if (over > 0) failed.push(`${path} ${width}${note}: geser samping ${over}px`);
    // Di dalam ruang Smart Classroom tombolnya ada di baris atas yang selebar layar (docs/148).
    const room = (await p.locator(".scr-room").count()) > 0;
    if (!room && Math.abs(left - want) > 1) failed.push(`${path} ${width}${note}: tidak sejajar (${left}, harusnya ${want})`);
    if (h !== (room ? 44 : 36)) failed.push(`${path} ${width}${note}: bentuk tombol berbeda (${h}px)`);
  } catch (e) {
    failed.push(`${path} ${width}${note}: tanpa tombol Kembali (${String(e).split("\n")[0].slice(0, 80)})`);
  }
  await p.close();
};
const jobs = [];
for (const width of [1440, 360]) {
  const ctx = await context(width);
  for (const path of PAGES) jobs.push(() => check(ctx, path, width));
}
const plain = await context(390, { role: "learner" });
for (const path of ["/course/add-material", "/resources/question-bank"]) jobs.push(() => check(plain, path, 390, " akses ditolak"));
const locked = await context(390, { role: "learner", access: false });
for (const path of ["/kanji/learn", "/tutor"]) jobs.push(() => check(locked, path, 390, " belum login siswa"));
for (const width of [1440, 360]) {
  const guest = await context(width, { login: false });
  for (const path of ["/login", "/register", "/program", "/sources"]) jobs.push(() => check(guest, path, width, " tamu"));
}
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift()); ) await j(); }));
ok(!failed.length, `satu tombol Kembali yang sejajar di ${PAGES.length + 2} halaman${failed.length ? "\n" + failed.join("\n") : ""}`);

const full = await context(1440);
const p = await full.newPage();
for (const [from, to] of [["/sources", "/"], ["/course/jft", "/#program"], ["/exam/prep", "/exam"]]) {
  const one = await full.newPage(); // tab baru: belum ada riwayat
  await one.goto(B + from);
  await back(one).click();
  await one.waitForURL((u) => (u.pathname + u.hash).startsWith(to));
  ok(true, `${from} dibuka langsung: Kembali ke ${to}`);
  await one.close();
}
await p.goto(`${B}/library/kanji/${encodeURIComponent("行")}`);
await back(p).filter({ hasText: "Kembali" }).waitFor();
const trail = (await p.getByTestId("page-back").innerText()).replace(/\s+/g, " ");
ok(trail === "Kembali Program › Kanji Master Class › 行", `jalur halaman kanji (${trail})`);
await p.goto(`${B}/kanji`);
await p.locator(".manabi-main").getByRole("link", { name: /Sumber/ }).or(p.locator('a[href^="/sources"]')).filter({ visible: true }).first().click();
await p.waitForURL("**/sources**");
await back(p).click();
await p.waitForURL("**/kanji");
ok(true, "Kembali pulang ke halaman sebelumnya");
await p.goto(`${B}/about/kurikulum`);
for (const [hash, want] of [["#hari-1", ""], ["#hari-2", ""]]) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.locator(".cu-crumbs a[href='/about/kurikulum']").waitFor();
  await back(p).click();
  await p.waitForFunction((w) => location.hash === w, want);
}
await p.locator(".cu-crumbs strong").waitFor();
await back(p).click();
await p.waitForURL("**/kanji");
ok(true, "Kurikulum: dari buku ke penjelasan, lalu satu tekanan ke halaman sebelumnya");
const order = await p.locator(".lp-header-row > *").evaluateAll((e) => e.map((x) => x.className.split(" ").pop()).slice(0, 3).join());
ok((await p.locator(".lp-header-row > .lp-home + .lp-explore").count()) === 1, `Beranda tepat di kiri Jelajahi (${order})`);
await p.getByTestId("lp-home").first().click();
await p.waitForURL(`${B}/`);
ok((await back(p).count()) === 0 && (await p.getByTestId("lp-home").first().getAttribute("aria-current")) === "page", "menu Beranda membuka beranda, tanpa tombol Kembali");
await full.close();

const NAME = { id: ["Beranda", "Kembali"], en: ["Home", "Back"], ja: ["ホーム", "戻る"] };
for (const [locale, [home, label]] of Object.entries(NAME)) {
  const ctx = await context(1280, { locale });
  const q = await ctx.newPage();
  await q.goto(`${B}/settings`);
  await back(q).filter({ hasText: label }).waitFor();
  ok((await q.getByTestId("lp-home").first().innerText()).trim() === home && (await back(q).innerText()).trim() === label, `teks ${locale}`);
  await ctx.close();
}
for (const width of [768, 360]) {
  const ctx = await context(width);
  const q = await ctx.newPage();
  await q.goto(`${B}/kanji`);
  await q.getByTestId("lp-home").filter({ visible: true }).click();
  await q.waitForURL(`${B}/`);
  await q.goto(`${B}/settings`);
  await q.goto(`${B}/tutor`);
  await q.locator(".lp-menu-btn").click();
  await q.getByTestId("lp-panel-home").click();
  await q.waitForURL(`${B}/`);
  ok(true, `Beranda terjangkau di ${width} px, juga dari halaman kelas`);
  await ctx.close();
}
await browser.close();
