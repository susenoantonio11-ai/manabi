// E2E pintu lima kelas (docs/160): menu Jelajahi sebagai tamu, akun tanpa program, siswa, dan akun official. Siswa dan official langsung
// di ruang kelas dengan video Sensei, lainnya di halaman Smart Classroom (Grammar: semua orang melihat penjelasan programnya dulu, docs/165). Juga tautan lama, tombol Kembali dan Keluar, dan isi bekas
// halaman depan di tab Materi dan Catatan, di 1440, 390, dan 360 px.
// Butuh backend lokal STUDENT_PORTAL_GATE=true, admin di E2E_EMAIL, dan KEYS=hasil class-entry-seed.py. OUT=folder menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
// PART=masuk hanya jalur dari menu, PART=isi hanya isi ruang dan tautan lama
const { OUT, PART } = process.env;
if (!process.env.KEYS) throw new Error("KEYS wajib diisi, lihat class-entry-seed.py");
const KEYS = JSON.parse(process.env.KEYS);
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
// [kelas, alamat menu, ruang, parameter pelajaran]
const CLASSES = [["vocabulary", "/vocabulary", "/vocabulary/learn", "word"], ["kanji", "/kanji", "/kanji/learn", "char"], ["grammar", "/grammar", "/grammar/learn", "point"], ["reading", "/practice/reading", "/practice/reading/class", "lesson"], ["choukai", "/practice/choukai", "/practice/choukai/learning/class", "talk"]];
const lessonOf = (id) => KEYS[id].replace(/^(lesson:reading-|lesson:choukai-|\w+:)/, "");

const browser = await chromium.launch();
const errors = [];
const stamp = Date.now();
const post = async (ctx, path, data) => {
  const r = await ctx.request.post(`${B}/api/v1/${path}`, { data });
  if (!r.ok()) throw new Error(`${path} ${r.status()} ${await r.text()}`);
  return r.json().catch(() => null);
};
const open = async (name, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 900 }, locale: "id-ID", hasTouch: width < 800 });
  await ctx.addInitScript(() => localStorage.getItem("manabi.locale") ?? localStorage.setItem("manabi.locale", "id"));
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  // Berkas video uji memang tidak ada, jadi hanya galat halaman yang dihitung
  page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
  return { ctx, page, at: (id) => page.getByTestId(id) };
};
/** Akun baru. enroll = daftar program lalu masuk dengan ID Siswa. */
const student = { email: `masuk-${stamp}@example.com`, password: "Password123" };
const register = async (ctx, enroll) => {
  await post(ctx, "auth/register", { email: enroll ? student.email : `tanpa-${stamp}@example.com`, password: "Password123", display_name: "Uji Masuk" });
  if (!enroll) return;
  const r = await post(ctx, "programs/enroll", { program: "jlpt", full_name: "Uji Masuk", target_level: "N5", password: "Password123" });
  student.id = JSON.stringify(r).match(/MNB-\d+-\d+/)[0];
};
const login = async (page, id, password) => {
  await page.goto(`${B}/login`);
  await page.fill("#identifier", id);
  await page.fill("#password", password);
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
};
/** Dari beranda, tekan Jelajahi lalu nama kelasnya, seperti yang dilakukan siswa. */
const explore = async (page, href) => {
  await page.goto(`${B}/`);
  await page.locator("[data-testid=lp-explore]:visible").first().click();
  await page.locator(`[data-testid=lp-panel] a[href="${href}"]`).first().click();
};
const tidy = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const promo = async (who, page) => {
  for (const [id, door] of CLASSES) {
    await explore(page, door);
    await page.waitForURL(B + (id === "grammar" ? door : "/smart-classroom"));
    await page.locator(id === "grammar" ? "[data-testid=grammar-hub]" : ".smr-seat").waitFor();
    ok(true, `${who}: ${id} membuka ${id === "grammar" ? "penjelasan programnya" : "halaman Smart Classroom"}`);
  }
  await page.goBack();
  ok(new URL(page.url()).pathname === "/", `${who}: kembali dari browser pulang ke beranda`);
};

const guest = async () => {
  const { page, ctx } = await open("tamu");
  await promo("tamu", page);
  await page.goto(`${B}/kanji?level=4`);
  ok(new URL(page.url()).pathname === "/smart-classroom", "tamu: alamat lengkap /kanji?level=4 juga ke halaman Smart Classroom");
  await page.goto(`${B}/grammar/learn`);
  await page.waitForURL(/\/login\?next=/);
  ok(true, "tamu: ruang kelasnya sendiri tetap meminta masuk");
  await ctx.close();
};
const noProgram = async () => {
  const { page, ctx } = await open("tanpa program");
  await register(ctx, false);
  await promo("tanpa program", page);
  await page.goto(`${B}/kanji/learn`);
  await page.getByTestId("student-gate").waitFor();
  ok(true, "tanpa program: ruang kelas tetap terkunci");
  await ctx.close();
};

const room = async (who, width, page, at) => {
  for (const [id, door, path, param] of CLASSES) {
    const seen = [];
    const watch = (f) => f === page.mainFrame() && seen.push(new URL(f.url()));
    page.on("framenavigated", watch);
    await explore(page, door);
    if (id === "grammar") await at("grammar-enter").first().click(); // penjelasan programnya dulu (docs/165)
    await page.waitForURL((u) => u.pathname === path && u.searchParams.get("view") === "class");
    await at("virtual-classroom").waitFor();
    page.off("framenavigated", watch);
    const u = new URL(page.url());
    ok(u.searchParams.get("tab") === "explain" && u.searchParams.get(param) === lessonOf(id), `${who} ${width}: ${id} langsung di Pembahasan pelajaran yang punya video (${u.search})`);
    await page.locator("[data-testid=explainer-video-player]").waitFor();
    ok((await at("class-dashboard").count()) === 0 && !seen.some((x) => x.pathname === "/smart-classroom"), `${who} ${width}: ${id} tanpa halaman pintu dan halaman depan`);
    ok((await tidy(page)) <= 0, `${who} ${width}: ${id} tanpa geser samping`);
    if (OUT) await page.screenshot({ path: `${OUT}/masuk-${who}-${id}-${width}.png` });
    // Satu tekanan Kembali pulang ke beranda, bukan ke pintu yang mengarahkan lagi
    await at("class-back").first().click();
    await page.waitForURL(id === "grammar" ? B + door : `${B}/`);
    ok(true, `${who} ${width}: ${id} Kembali pulang ke halaman sebelumnya`);
  }
};
const inside = async (who, width, page, at) => {
  for (const [id, , path] of CLASSES) {
    await page.goto(`${B}${path}?view=dashboard`);
    await at("virtual-classroom").waitFor();
    ok((await at("class-dashboard").count()) === 0, `${who} ${width}: ${id} alamat halaman depan lama membuka ruangnya`);
    await at("virtual-tab-materials").click();
    await at("class-tab-material").click();
    await page.locator(".scr-finder").waitFor({ state: "attached" });
    const finder = { vocabulary: "vocabulary-finder", kanji: "kanji-finder", grammar: "grammar-finder", reading: "reading-center" }[id];
    if (finder) await at(finder).waitFor();
    ok((await tidy(page)) <= 0, `${who} ${width}: ${id} pencari pelajaran ada di tab Materi, rapi`);
    if (OUT) await page.screenshot({ path: `${OUT}/materi-${who}-${id}-${width}.png`, fullPage: true });
    await at("virtual-tab-notes").click();
    await at("dash-notes").waitFor();
    await page.waitForFunction(() => !document.querySelector("[data-testid=dash-history] [aria-busy]"));
    ok((await at("dash-goal").count()) === 1 && (await tidy(page)) <= 0, `${who} ${width}: ${id} catatan, riwayat, dan tujuan ada di tab Catatan, rapi`);
    if (OUT) await page.screenshot({ path: `${OUT}/catatan-${who}-${id}-${width}.png`, fullPage: true });
  }
  // Lama belajar dan video panduan ada di Pengaturan ruang
  await at("virtual-settings").click();
  await at("room-minutes").selectOption("25");
  await page.waitForFunction(() => /25/.test(document.querySelector("[data-testid=virtual-timer]").textContent));
  await at("room-guide").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=dash-guide-dialog] video")?.readyState > 0);
  ok(true, `${who} ${width}: lama belajar dan video panduan ada di Pengaturan`);
  await page.locator("[data-testid=dash-guide-dialog] button").click();
  await at("virtual-class-exit").click();
  await page.waitForURL(`${B}/#program`);
  ok(true, `${who} ${width}: Keluar ke daftar program`);
};
const links = async (page, at) => {
  const go = async (path, test, name) => {
    await page.goto(B + path);
    await page.waitForURL((u) => u.pathname.includes("/learn") && u.searchParams.get("view") !== "dashboard" && (u.searchParams.has("tab") || u.searchParams.has("view")));
    await at("virtual-classroom").waitFor();
    ok(await test(new URL(page.url()).searchParams), name);
  };
  await go("/grammar?level=3", (q) => q.get("level") === "3" && q.get("tab") === "board" && !!q.get("point"), "level dari tautan dipakai, tanpa video dibuka di Smartboard");
  const own = (await (await page.request.get(`${B}/api/v1/grammar?level=4`)).json())[0];
  await go(`/grammar/learn?view=dashboard&level=4&point=${own.id}&minutes=10`, (q) => q.get("point") === own.id && q.get("minutes") === "10", "pelajaran dan lama belajar dari tautan tidak diganti");
  await go("/library/vocabulary?word=%E9%9B%BB%E8%BB%8A", async () => (await at("vocabulary-find-input").inputValue()) === "電車", "tautan kata lama membuka pencarinya");
  await go("/vocabulary/learn?view=dashboard&word=%E9%9B%BB%E8%BB%8A", async () => (await at("vocabulary-find-input").inputValue()) === "電車", "tautan kata di Favorit lama membuka pencarinya");
  await go("/library/kanji", async () => at("kanji-finder").isVisible(), "daftar kanji lama membuka pencari kanji di kelas");
  await go("/grammar/learn?tab=practice&drill=flashcard", (q) => q.get("tab") === "practice", "tautan latihan langsung tidak berubah");
};

if (PART !== "isi") await Promise.all([guest(), noProgram()]);
{
  const s = await open("siswa");
  await register(s.ctx, true);
  await s.page.goto(`${B}/`);
  const enrolled = await (await s.ctx.request.get(`${B}/api/v1/student-portal/me`)).json();
  if (!enrolled.access) {
    await explore(s.page, "/kanji");
    await s.at("student-gate").waitFor();
    ok(new URL(s.page.url()).pathname === "/kanji/learn", "siswa yang belum masuk dengan ID Siswa: di ruangnya ada tombol masuk");
  }
  await s.ctx.close();
}
const run = async (who, id, password, width) => {
  const s = await open(`${who} ${width}`, width);
  await login(s.page, id, password);
  if (PART !== "isi") await room(who, width, s.page, s.at);
  if (PART !== "masuk") await inside(who, width, s.page, s.at);
  if (PART !== "masuk" && who === "siswa" && width === 1440) await links(s.page, s.at);
  await s.ctx.close();
};
const admin = [process.env.E2E_EMAIL || "demo@example.com", process.env.E2E_PASSWORD || "DemoPass123!"];
{
  // Pelajaran yang punya video uji ditandai belum dipelajari untuk akun official, karena yang sudah selesai tidak ditawarkan lagi
  const s = await open("official");
  await login(s.page, ...admin);
  await post(s.ctx, `kanji-library/kanji/${encodeURIComponent(lessonOf("kanji"))}/status`, { status: "not_started" });
  for (const path of [`vocab/words/${lessonOf("vocabulary")}/state`, `grammar/${lessonOf("grammar")}/state`]) ok((await s.ctx.request.put(`${B}/api/v1/${path}`, { data: { status: "new" } })).ok(), `status ${path.split("/")[0]} diatur ulang`);
  await s.ctx.close();
}
await Promise.all([run("siswa", student.id, "Password123", 1440), run("official", ...admin, 1440)]);
await Promise.all([run("siswa", student.id, "Password123", 360), run("official", ...admin, 390)]);
ok(!errors.length, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
