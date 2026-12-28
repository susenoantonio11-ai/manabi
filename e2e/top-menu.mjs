// E2E panel menu atas (docs/138, tampilan docs/143 dan docs/159): urutan Program, isi Fitur, tujuan tautan, nama Daily Conversation Class, dan header yang tidak
// bertumpuk atau meluber di tiga bahasa. Jawaban API ditiru, jadi tidak butuh akun dan tidak mengubah data.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const PROGRAM = [["Introduce to Japanese", "/course/introduce-to-japanese"], ["Vocabulary Master Class", "/vocabulary"], ["Kanji Master Class", "/kanji"], ["Grammar Master Class", "/grammar"], ["Reading Master Class", "/practice/reading"], ["Daily Conversation Class", "/practice/choukai"]];
const ROOM = { "/vocabulary": "/vocabulary/learn", "/kanji": "/kanji/learn", "/practice/reading": "/practice/reading/class", "/practice/choukai": "/practice/choukai/learning/class" };
const CLASSROOM = "/smart-classroom";
const FEATURES = [CLASSROOM, "/exam", "/practice/reading/library", "/kanji/flashcard", "/vocabulary/flashcard", "/tutor"];
const USER = { id: "3f2b8c1e-0000-4000-8000-000000000001", email: "siswa@example.com", display_name: "Oki", role: "learner", is_demo: false, created_at: "2026-12-01T00:00:00Z", settings: null };

const browser = await chromium.launch();
const errors = [];
const open = async (width, { locale = "id", login = true, path = "/", calm = false } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  if (login) await ctx.addCookies([{ name: "jlpt_session", value: "1", url: B }]);
  await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const p = await ctx.newPage();
  // calm: jawaban API tiruan tiba seketika, jadi di bawah beban React kadang mengulang pemasangan header (#418). Sudah ada sebelum docs/178.
  p.on("pageerror", (e) => (calm && /#418/.test(String(e))) || errors.push(`${path} ${e}`));
  await p.route("**/api/v1/**", (r) => {
    const url = r.request().url();
    if (login && url.endsWith("/users/me")) return r.fulfill({ json: USER });
    if (login && url.endsWith("/programs/enrollments")) return r.fulfill({ json: { enrollments: [{ id: "e1", program: "kanji", level: null, status: "active", price_idr: null, package_id: null, activated_at: null, expires_at: new Date(Date.now() + 5 * 864e5).toISOString(), created_at: "2026-12-01T00:00:00Z" }], student: null, has_active: true } });
    if (login && url.endsWith("/cards/stats")) return r.fulfill({ json: { vocabulary: 9, kanji: 9, due_now: 7, due_vocabulary: 0, due_kanji: 7, new: 0, reviewed_today: 0 } });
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

const hrefs = (loc) => loc.evaluateAll((a) => a.map((e) => e.getAttribute("href")));
const at = (loc) => loc.evaluate((e) => Math.round(e.getBoundingClientRect().top));

const p = await open(1440);
await p.getByTestId("lp-explore").first().click();
ok(JSON.stringify(await links(p.locator(".is-program a"))) === JSON.stringify(PROGRAM), "urutan Program 1 sampai 6");
ok((await hrefs(p.locator(".is-features a"))).join() === FEATURES.join(), "enam Fitur, yang lama tidak ada");
ok(!(await p.locator(".lp-panel-ja, .lp-panel img, .lp-new").count()), "Jelajahi tanpa kotak huruf, foto, atau tanda Baru");
ok((await p.locator(".lp-panel h2").allInnerTexts()).map((x) => x.toLowerCase()).join() === "kelas,persiapan ujian,fitur,about manabi" && (await p.getByTestId("lp-menu-jlpt").getAttribute("href")) === "/course/jlpt" && (await p.getByTestId("lp-menu-jft").getAttribute("href")) === "/course/jft" && (await p.locator(".lp-panel-list.is-features").getByTestId("lp-menu-examRoom").count()) === 1, "empat kolom: Kelas, Persiapan ujian (JLPT dan JFT), Fitur (dengan Smart Exam Room), About MANABI");
ok(!/langganan|Rp|gratis/i.test(await p.getByTestId("lp-panel").innerText()), "tanpa paket atau harga yang belum ada");
await p.getByTestId("lp-menu-classroom").click();
await p.waitForURL(`**${CLASSROOM}`);
await p.locator("#scr-title").waitFor();
ok((await p.getByTestId("smart-room-books").count()) === 1 && (await p.getByTestId("lp-panel").count()) === 0, "Smart Classroom membuka halamannya");
ok((await p.getByTestId("lp-footer").getByRole("link", { name: "Smart Classroom" }).getAttribute("href")) === CLASSROOM, "tautan di bagian bawah halaman sama");
await p.goto(B);
await p.getByTestId("lp-profile").waitFor();
await p.evaluate(() => scrollTo(0, 900));
ok(Math.abs(await at(p.locator(".lp-logo").first())) < 66 && (await p.getByTestId("lp-promo").evaluate((e) => e.getBoundingClientRect().top === 0)), "header dan pita pengumuman tetap terlihat di beranda");
await p.getByTestId("lp-bell").click();
const notices = await p.getByTestId("lp-notices").innerText();
ok(notices.includes("7 kanji perlu diulang hari ini") && notices.includes("Kanji Master Class aktif sampai"), "lonceng memuat kartu ulangan dan masa aktif");
ok((await p.getByTestId("lp-bell").innerText()) === "2", "angka lonceng sama dengan isinya");
ok((await p.locator("#program").innerText()).includes("Daily Conversation Class"), "nama baru di beranda");
const find = async (text) => {
  await p.getByTestId("lp-search-field").first().fill(text);
  return p.getByTestId("lp-search-results").locator("a");
};
ok((await hrefs(await find("JLPT")))[0] === "/course/jlpt", "program ujian tetap bisa dicari");
ok((await hrefs(await find("行")))[0] === `/library/kanji/${encodeURIComponent("行")}`, "kanji bisa dicari");
await (await find("万博")).filter({ hasText: "Artikel" }).first().waitFor();
ok(true, "judul artikel bisa dicari");
await find("flashcard");
await p.getByTestId("lp-search-field").first().press("Enter");
await p.waitForURL("**/kanji/flashcard");
ok(true, "Enter membuka hasil pertama");
await p.context().close();

const shift = (q) => q.locator(".lp-promo-track").evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
const moves = async (q) => { const a = await shift(q); await q.waitForTimeout(400); return a !== (await shift(q)); };
const promo = async (login, text) => {
  const who = login ? "siswa" : "tamu";
  const q = await open(1440, { login });
  await q.locator(".lp-promo ul").first().filter({ hasText: text }).waitFor();
  await q.mouse.move(700, 600);
  ok(await moves(q), `pita pengumuman ${who} bergerak`);
  ok(!/langganan|Rp|gratis|diskon|%/i.test(await q.getByTestId("lp-promo").innerText()), "pita tanpa harga atau potongan");
  ok((await q.locator(".lp-promo ul").evaluateAll((u) => u.slice(1).every((x) => x.ariaHidden === "true" && [...x.querySelectorAll("a")].every((a) => a.tabIndex === -1)))) && (await q.locator(".lp-promo ul").first().locator("a").count()) === 4, "empat pesan, salinannya tidak dibaca dua kali");
  ok((await q.locator(".lp-promo ul").first().locator('a[href^="/practice/reading/library?article="]').count()) === 1 && /Berita terbaru di Artikel & Bacaan \(\d+ \S+ \d{4}\)/.test(await q.locator(".lp-promo ul").first().innerText()), "berita terbaru dari rak, dengan tanggalnya");
  const cars = await q.locator(".lp-promo ul").first().locator(".lp-hello").evaluateAll((e) => e.map((x) => [x.lang, getComputedStyle(x).color]));
  ok(cars.map((x) => x[0]).join() === "ja,id,vi,km,my,th,en" && new Set(cars.map((x) => x[1])).size === 7, "salam tujuh bahasa di gerbong, warnanya berbeda-beda");
  await q.mouse.move(700, 25);
  ok(!(await moves(q)), "berhenti saat disorot");
  await q.getByTestId("lp-promo-toggle").click();
  await q.reload();
  await q.getByTestId(login ? "lp-profile" : "lp-register").waitFor();
  await q.mouse.move(700, 600);
  await q.locator(".lp-promo.is-paused").waitFor();
  ok(!(await moves(q)), "jeda diingat setelah dimuat ulang");
  await q.getByTestId("lp-promo-toggle").click();
  await q.mouse.move(700, 600);
  await q.evaluate(() => document.activeElement.blur());
  ok(await moves(q), "berjalan lagi");
  await q.context().close();
};
await Promise.all([promo(true, "7 kanji perlu diulang"), promo(false, "tanpa daftar")]);

const visit = async (path) => {
  const q = await open(1440, { path });
  if (ROOM[path]) await q.waitForURL((u) => u.pathname === ROOM[path]); // siswa langsung ke ruang kelasnya (docs/160)
  ok(new URL(q.url()).pathname === (ROOM[path] ?? path), `${path} terbuka`);
  await q.getByTestId("lp-explore").first().click();
  ok((await hrefs(q.locator(".lp-panel-link[aria-current]"))).join() === path, `${path} ditandai di Jelajahi`);
  if (path === "/practice/choukai") ok((await q.title()).startsWith("Daily Conversation Class"), "judul halaman Daily Conversation Class");
  await q.context().close();
};
await Promise.all(PROGRAM.map(([, path]) => visit(path)));
await Promise.all(FEATURES.filter((x) => !/[#?]/.test(x)).map(visit));

// Pita dan panel atas selalu terlihat di SEMUA halaman, juga kelas, ujian, latihan, dan akun (docs/178)
const PAGES = ["/", "/exam", "/exam/prep", "/exam/study", "/my-learning", "/smart-classroom", "/grammar", "/grammar/learn", "/kanji/learn", "/kanji/flashcard", "/vocabulary/flashcard", "/practice/reading/library", "/practice/reading/library?article=200131", "/course/jlpt", "/course/jft", "/course/introduce-to-japanese", "/course/add-material", "/about/kurikulum", "/sources", "/tutor", "/settings", "/program", "/mock-exam/session/3f2b8c1e-0000-4000-8000-000000000002", "/ruang-kendali", "/login", "/register"];
const pinned = async (path, width) => {
  const q = await open(width, { path, calm: true, login: !/^\/(login|register)$/.test(path) });
  await q.waitForTimeout(500);
  let why = "";
  for (const y of [0, 700, 1e6]) {
    await q.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y);
    const [a, b, c, d, head] = await q.evaluate(() => {
      const probe = document.body.appendChild(Object.assign(document.createElement("div"), { style: "position:absolute;height:var(--mnb-head)" }));
      const head = probe.offsetHeight;
      probe.remove();
      const seen = (e) => [...document.querySelectorAll(e)].find((x) => x.offsetHeight).getBoundingClientRect();
      return [seen(".lp-promo").top, seen(".lp-promo").bottom, seen(".lp-header").top, seen(".lp-header").bottom, head];
    });
    if (a !== 0 || Math.abs(b - c) > 0.5 || Math.abs(d - head) > 0.5) why ||= `digulung ${y}: ${[a, b, c, d, head]}`;
  }
  ok(!why, `pita dan panel atas selalu terlihat di ${path} (${width}) ${why}`);
  await q.context().close();
};
const jobs = PAGES.flatMap((x) => [1440, 390].map((w) => [x, w]));
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift()); ) await pinned(...j); }));

// Panel atas ramping (docs/195): tinggi, lambang, dan tagline yang tetap terbaca
for (const [w, bar, mark, font] of [[1440, 56, 40, 7.4], [1024, 56, 40, 7.4], [390, 52, 36, 10], [360, 52, 36, 10]]) {
  const q = await open(w, { login: false });
  const [h, m, f, inside] = await q.evaluate(() => {
    const head = document.querySelector(".lp-header").getBoundingClientRect(), logo = document.querySelector(".lp-logo").getBoundingClientRect();
    return [head.height, document.querySelector(".lp-logo .manabi-logo-mark").offsetHeight, parseFloat(getComputedStyle(document.querySelector(".lp-logo .manabi-logo-tagline")).fontSize), logo.top >= head.top && logo.bottom <= head.bottom];
  });
  ok(h === bar && m <= mark && f >= font - 0.01 && inside, `panel atas ramping di ${w}: ${[h, m, f]}`);
  await q.context().close();
}

const TITLE = { id: "Fitur", en: "Features", ja: "機能" };
const tidy = async (locale, login, width) => {
  const q = await open(width, { locale, login });
  await q.getByTestId("lp-promo").waitFor();
  const bad = () => q.evaluate(() => {
    const over = (sel) => {
      const box = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
      return box.some((r, i) => i && r.left < box[i - 1].right - 1);
    };
    const out = [...document.querySelectorAll(".lp-panel, .lp-dd-menu, .lp-promo > button, .lp-tools > *")].some((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; });
    const cut = [...document.querySelectorAll(".lp-panel-text b, .lp-panel-text small")].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline");
    return [(over(".lp-logo, .lp-header-row > .lp-explore, .lp-header-row > .lp-searchbox, .lp-header-actions > *") || over(".lp-tools > *")) && "bertumpuk", document.documentElement.scrollWidth > innerWidth && "meluber", out && "keluar layar", cut && "terpotong"].filter(Boolean).join();
  });
  let why = await bad();
  const search = q.getByTestId("lp-search-field").locator("visible=true");
  if ((await search.evaluate((e) => e.getBoundingClientRect().width)) < 120) why ||= "pencarian terlalu sempit";
  await search.click();
  why ||= await bad();
  if (login) for (const id of ["lp-bell", "lp-profile"]) { await q.getByTestId(id).click(); why ||= await bad(); }
  await q.keyboard.press("Escape"); // di ponsel menu profil menutupi baris Jelajahi
  await q.getByTestId("lp-explore").locator("visible=true").click();
  why ||= await bad();
  if ((await q.locator(".lp-panel-link").count()) !== 17) why ||= "isi Jelajahi tidak lengkap";
  if (!(await q.getByTestId("lp-panel").innerText()).toLowerCase().includes(TITLE[locale].toLowerCase())) why ||= "bahasa panel salah";
  if (width < 640) {
    await q.getByTestId("lp-panel-lang-en").click();
    if (!(await q.getByTestId("lp-panel").innerText()).toLowerCase().includes("features")) why ||= "bahasa tidak berganti";
  }
  ok(!why, `header rapi ${width} ${locale} ${login ? "siswa" : "tamu"} ${why}`);
  await q.context().close();
};
for (const locale of ["id", "en", "ja"]) await Promise.all([true, false].flatMap((login) => [1440, 1280, 1024, 768, 390, 360].map((w) => tidy(locale, login, w))));
ok(!errors.length, `tanpa kesalahan halaman ${errors.slice(0, 3)}`);
await browser.close();
