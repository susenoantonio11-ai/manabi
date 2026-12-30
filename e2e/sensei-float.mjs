// E2E chat mengambang マナビ先生 (docs/124): tamu bertanya dari beranda, komputer dan ponsel, tiga bahasa, dan halaman tanpa tombol.
// Tamu dijawab dari jawaban siap pakai tanpa AI (docs/205), akun yang masuk dijawab AI. Butuh backend dengan AI_PROVIDER=mock.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const browser = await chromium.launch();
const errors = [];
const context = async (width, height, locale) => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: width < 640, isMobile: width < 640 });
  if (locale) await ctx.addInitScript((l) => localStorage.setItem("manabi.locale", l), locale);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  return page;
};
const shot = (p, name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png` });
// Next menyimpan halaman sebelumnya tersembunyi di DOM, jadi hanya yang terlihat yang dihitung
const seen = (p, id) => p.getByTestId(id).filter({ visible: true });
const inside = async (p, id) => {
  const b = await seen(p, id).boundingBox();
  const v = p.viewportSize();
  return b && b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + 0.5 && b.y + b.height <= v.height + 0.5;
};
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const NEWS = "/practice/reading/library?article=200219";
const GREETING = ["おはよう。。。！", "元気なの？", "これから、一緒に勉強しようや！", "何か手伝えることはあるの？"];
// Sapaan (docs/199): ditahan saat disorot, diputar lagi setiap situs dibuka, dan berhenti setelah ditutup
const at = (h, m = 0) => new Date(2026, 11, 29, h, m);
const greeting = async () => {
  await Promise.all([[3, 59, "こんばんは"], [4, 0, "おはよう"], [10, 59, "おはよう"], [11, 0, "こんにちは"], [17, 59, "こんにちは"], [18, 0, "こんばんは"]].map(async ([h, m, hello]) => {
    const c = await context(360, 740, "id");
    await c.clock.setFixedTime(at(h, m));
    await c.goto(`${B}/`);
    await seen(c, "sensei-greeting").waitFor();
    ok((await seen(c, "sensei-greeting").innerText()).trim() === `${hello}。。。！`, `jam ${h}:${m}: ${hello}`);
    await c.context().close();
  }));
  const p = await context(1440, 900, "en");
  await p.clock.setFixedTime(at(8));
  const say = () => seen(p, "sensei-greeting");
  await p.goto(`${B}/`);
  await say().hover();
  await p.waitForTimeout(3500);
  ok((await say().innerText()).trim() === GREETING[0], "sapaan ditahan selama disorot, dan tetap Jepang di situs berbahasa Inggris");
  await p.mouse.move(5, 500);
  await say().filter({ hasText: GREETING[1] }).waitFor({ timeout: 6000 });
  await p.reload();
  await say().filter({ hasText: GREETING[0] }).waitFor();
  ok(true, "membuka situs lagi: sapaan dari kalimat pertama");
  await say().locator(".snf-x").click();
  await p.reload();
  await seen(p, "sensei-float-open").locator(".snl[data-live]").waitFor();
  await p.waitForTimeout(2000);
  ok((await say().count()) === 0, "setelah ditutup tidak menyapa lagi di tab ini");
  const r = await context(390, 844, "id");
  const next = () => seen(r, "sensei-greeting");
  // Detik demi detik, supaya React sempat memasang penghitung kalimat berikutnya
  const pass = async (seconds) => { for (let i = 0; i < seconds; i++) { await r.clock.runFor(1000); await r.evaluate(() => 0); } };
  await r.clock.install({ time: at(10, 58) });
  await r.goto(`${B}/`);
  await next().filter({ hasText: GREETING[0] }).waitFor();
  await pass(19);
  ok((await next().count()) === 0, "sapaan selesai sesudah kalimat keempat");
  await pass(95);
  ok((await next().count()) === 0, "belum 2 menit: Sensei diam");
  await pass(8);
  ok((await next().innerText()).trim() === "こんにちは。。。！", "2 menit kemudian menyapa lagi, salamnya mengikuti jam yang baru");
  ok((await r.locator(".snf-say").filter({ visible: true }).getAttribute("aria-live")) === "off", "ulangan tidak menyela pembaca layar");
  await pass(125);
  ok((await next().count()) === 1, "terus berulang setiap 2 menit");
  await pass(30);
  ok((await next().count()) === 0, "jeda di antara dua sapaan");
  await seen(r, "sensei-float-open").click();
  await r.keyboard.press("Escape");
  await seen(r, "sensei-float-open").waitFor();
  await pass(300);
  ok((await next().count()) === 0, "setelah chat dibuka, sapaan tidak berulang lagi");
  const q = await context(360, 740, "id");
  await q.route("**/site/sensei", (r) => r.fulfill({ json: { configured: false } }));
  await q.goto(`${B}/`);
  await q.waitForTimeout(2500);
  ok((await seen(q, "sensei-greeting").count()) === 0, "AI mati: Sensei tidak menyapa");
  // Semua halaman yang punya ikon chat (user 2026-12-30), bukan hanya beranda
  for (const width of [1440, 360]) {
    const h = await context(width, 800, "id");
    await h.clock.setFixedTime(at(8));
    for (const path of ["/smart-classroom", "/exam", "/grammar", "/about/kurikulum", "/login", "/sources"]) {
      await h.goto(`${B}${path}`);
      await seen(h, "sensei-greeting").filter({ hasText: GREETING[0] }).waitFor();
      ok((await inside(h, "sensei-greeting")) && (await wide(h)) <= 0, `${width}px ${path}: Sensei menyapa`);
    }
    await h.context().close();
  }
  // Pindah halaman lewat tautan: jaraknya tetap 2 menit, tidak dimulai lagi di setiap halaman
  const m = await context(1440, 900, "id");
  const walk = async (seconds) => { for (let i = 0; i < seconds; i++) { await m.clock.runFor(1000); await m.evaluate(() => 0); } };
  await m.clock.install({ time: at(8) });
  await m.goto(`${B}/sources`);
  await seen(m, "sensei-greeting").waitFor();
  await walk(20);
  await seen(m, "lp-home").click();
  await m.waitForURL(`${B}/`);
  await walk(60);
  ok((await seen(m, "sensei-greeting").count()) === 0, "pindah halaman tidak memulai sapaan dari awal");
  await walk(45);
  ok((await seen(m, "sensei-greeting").count()) === 1, "2 menit dihitung lintas halaman");
  await seen(m, "sensei-greeting").locator(".snf-x").click();
  await m.goto(`${B}/smart-classroom`);
  await seen(m, "sensei-float-open").locator(".snl[data-live]").waitFor();
  await walk(4);
  ok((await seen(m, "sensei-greeting").count()) === 0, "ditutup di satu halaman: halaman lain ikut diam");
};

// Baris alat ruang kelas di ponsel: selebar layar di tiga bahasa, jadi ikon chat tidak terdorong keluar
const roomTools = async () => {
  // Satu login untuk semua ukuran, karena server membatasi jumlah login
  const p = await context(360, 800);
  ok((await p.request.post(`${B}/api/v1/auth/login`, { headers: { origin: B }, data: { email: "demo@example.com", password: "DemoPass123!" } })).ok(), "ruang kelas: masuk");
  await p.goto(`${B}/sources`);
  for (const [l, width] of [["en", 360], ["en", 390], ["en", 430], ["en", 520], ["en", 560], ["id", 360], ["ja", 360]]) {
    await p.evaluate((v) => localStorage.setItem("manabi.locale", v), l);
    await p.setViewportSize({ width, height: 800 });
    await p.goto(`${B}/grammar/learn?view=class&tab=board`);
    await p.locator(`html[lang="${l}"]`).waitFor();
    await seen(p, "class-tool-chat").waitFor();
    // Alat Catat baru muncul setelah akunnya terbaca, jadi ditunggu dulu: di mesin yang sibuk bisa lebih dari satu detik
    await p.locator(".scr-side .scr-tool").filter({ visible: true }).nth(3).waitFor();
    await p.waitForTimeout(800);
    const tools = await p.locator(".scr-side .scr-tool").filter({ visible: true }).evaluateAll((all) => all.map((e) => { const b = e.getBoundingClientRect(); const t = e.querySelector("span").getBoundingClientRect(); return { l: Math.min(b.left, t.left), r: Math.max(b.right, t.right), h: b.height }; }));
    ok(tools.length === 4 && tools.every((t, i) => t.l >= 0 && t.r <= width && t.h >= 44 && (i === 0 || t.l >= tools[i - 1].r)) && (await inside(p, "class-tool-chat")) && (await wide(p)) <= 0, `ruang kelas ${l} ${width}px: empat alat dan ikon chat di dalam layar`);
    await shot(p, `alat-${l}-${width}`);
  }
  // Sapaan di ruang kelas dan ruang baca berita: di atas foto Sensei, tidak di tab Latihan
  for (const [width, height] of [[1440, 900], [360, 800]]) {
    await p.setViewportSize({ width, height });
    for (const path of ["/grammar/learn?view=class&tab=board", "/grammar/learn?view=class&tab=notes", NEWS]) {
      await p.goto(`${B}${path}`);
      await seen(p, "sensei-greeting").waitFor({ timeout: 15000 });
      await p.waitForTimeout(400);
      const [say, face] = [await seen(p, "sensei-greeting").boundingBox(), await seen(p, "class-tool-chat").boundingBox()];
      ok((await inside(p, "sensei-greeting")) && say.y + say.height <= face.y && face.y - say.y - say.height < 30 && (await wide(p)) <= 0, `${width}px ${path}: Sensei menyapa tepat di atas fotonya`);
      await shot(p, `sapaan-kelas-${width}-${path.includes("notes") ? "catatan" : path === NEWS ? "berita" : "papan"}`);
    }
    await p.goto(`${B}/grammar/learn?view=class&tab=practice`);
    await seen(p, "class-tool-chat").locator(".snl[data-live]").waitFor();
    await p.waitForTimeout(7000);
    ok((await p.getByTestId("sensei-greeting").count()) === 0, `${width}px: tidak menyapa di tab Latihan`);
  }
  await p.goto(`${B}/grammar/learn?view=class&tab=board`);
  await seen(p, "sensei-greeting").locator("button").first().click({ timeout: 15000 });
  await seen(p, "class-chat-panel").waitFor();
  ok((await p.getByTestId("sensei-greeting").count()) === 0, "ruang kelas: sapaan ditekan, chatnya terbuka");
};

const guest = (width, height) => async () => {
  const p = await context(width, height);
  const at = (id) => seen(p, id);
  const n = `${width}px`;
  await p.clock.setFixedTime(new Date(2026, 11, 29, 8));
  await p.goto(`${B}/`);
  await at("sensei-float-open").waitFor();
  const b = await at("sensei-float-open").boundingBox();
  ok(b.x + b.width > width - 40 && b.y + b.height > height - 40 && (await inside(p, "sensei-float-open")), `${n}: tombol di pojok kanan bawah`);
  for (const [i, text] of GREETING.entries()) {
    await at("sensei-greeting").filter({ hasText: text }).waitFor({ timeout: 6000 });
    // Animasi munculnya membesar sebentar, jadi diukur setelah selesai
    await p.waitForTimeout(400);
    ok((await at("sensei-greeting").count()) === 1 && (await inside(p, "sensei-greeting")) && (await seen(p, "sensei-greeting").boundingBox()).x >= 15 && (await wide(p)) === 0, `${n}: kalimat ${i + 1} terlihat utuh: ${text}`);
    await shot(p, `sapaan-${width}-${i + 1}`);
  }
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(400);
  const covered = await p.evaluate(() => {
    const f = document.querySelector(".snf-open").getBoundingClientRect();
    return [...document.querySelectorAll(".hm-footer a, .hm-footer select")].map((e) => e.getBoundingClientRect()).filter((r) => r.right > f.left && r.left < f.right && r.bottom > f.top && r.top < f.bottom).length;
  });
  ok(covered === 0, `${n}: tombol tidak menutupi tautan di ujung halaman`);
  await shot(p, `ujung-${width}`);
  await at("sensei-float-open").click();
  await at("sensei-float").waitFor();
  ok((await inside(p, "sensei-float")) && (await wide(p)) === 0, `${n}: panel chat muat di layar`);
  await p.locator('[data-testid="sensei-float-question"]:enabled').first().waitFor();
  await shot(p, `panel-${width}`);
  await at("sensei-float-question").nth(1).click();
  await at("sensei-float-reply").waitFor();
  const text = await at("sensei-float-reply").innerText();
  ok(text.includes("ID Siswa (diawali MNB-)") && !text.includes("**") && !text.includes("[MOCK]"), `${n}: tamu mendapat jawaban siap pakai tanpa AI, tanda ** menjadi huruf tebal`);
  ok((await p.locator(".snf-ai nav a").allInnerTexts()).join() === "Daftar", `${n}: tautan halaman yang membantu`);
  const panel = await p.locator(".snf-panel").innerText();
  ok(panel.includes("jawaban siap pakai") && panel.includes("bukan dari AI"), `${n}: tertulis jujur bahwa jawabannya bukan dari AI`);
  await at("sensei-float-next").filter({ hasText: "Apa itu ID Siswa?" }).click();
  await at("sensei-float-reply").nth(1).waitFor();
  ok((await at("sensei-float-reply").nth(1).innerText()).startsWith("ID Siswa adalah"), `${n}: pertanyaan berikutnya bisa ditekan`);
  await at("sensei-float-input").fill("resep nasi goreng");
  await at("sensei-float-send").click();
  await at("sensei-float-reply").nth(2).waitFor();
  ok((await at("sensei-float-reply").nth(2).innerText()).includes("belum punya jawaban") && (await at("sensei-float-next").count()) === 4, `${n}: pertanyaan yang belum ada jawabannya ditulis jujur, dengan empat pilihan`);
  ok((await wide(p)) === 0 && (await p.locator(".snf-body").evaluate((e) => e.scrollWidth <= e.clientWidth)), `${n}: tanpa geser samping`);
  await shot(p, `jawaban-${width}`);
  const color = await p.evaluate(() => [...document.querySelectorAll(".snf-panel *")].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.data.trim()) && getComputedStyle(e).color !== "rgb(17, 17, 17)").length);
  ok(color === 0, `${n}: semua teks hitam`);
  await p.locator(".snf-ai nav a").first().click();
  await p.waitForURL("**/register");
  await at("sensei-float-open").waitFor();
  ok((await at("sensei-float").count()) === 0, `${n}: panel tertutup setelah pindah halaman`);
  ok((await at("sensei-float-open").getAttribute("title")) === "Tanya Manabi Sensei", `${n}: bahasa tetap sama di halaman tujuan`);
  await shot(p, `daftar-${width}`);
  await at("sensei-float-open").click();
  ok((await at("sensei-float-reply").count()) === 3, `${n}: percakapan masih ada di halaman lain`);
  await p.keyboard.press("Escape");
  await at("sensei-float-open").waitFor();
  ok(await p.evaluate(() => document.activeElement?.className === "snf-open"), `${n}: Esc menutup panel dan fokus kembali ke tombol`);
  await p.goto(`${B}/smart-classroom`);
  await at("sensei-float-open").waitFor();
  await p.waitForTimeout(1800);
  ok((await at("sensei-greeting").count()) === 0, `${n}: chat pernah dibuka, halaman lain tidak menyapa lagi`);
};

const languages = async () => {
  for (const [l, title] of [["en", "Ask Manabi Sensei"], ["ja", "マナビ先生に聞く"]]) {
    const p = await context(390, 844, l);
    await p.goto(`${B}/`);
    await p.getByRole("button", { name: title }).click();
    await p.locator('[data-testid="sensei-float-question"]:enabled').first().waitFor();
    await shot(p, `panel-390-${l}`);
    ok(await inside(p, "sensei-float"), `bahasa ${l}: ${title}`);
  }
};

// Jawaban siap pakai dalam 12 bahasa (docs/205): dipilih tamu, atau mengikuti bahasa pertanyaannya
const answers = (width) => async () => {
  const p = await context(width, 780, "id");
  const at = (id) => seen(p, id);
  await p.goto(`${B}/`);
  await at("sensei-float-open").click();
  await at("sensei-float-lang").waitFor();
  ok((await at("sensei-float-lang").inputValue()) === "id" && (await at("sensei-float-lang").locator("option").count()) === 12, `${width}px: 12 bahasa jawaban, awalnya bahasa situs`);
  const site = await at("sensei-float-intro").innerText();
  let n = 0;
  for (const [code, script] of [["km", /[\u1780-\u17ff]/], ["my", /[\u1000-\u109f]/], ["th", /[\u0e00-\u0e7f]/], ["vi", /[\u1ea0-\u1ef9]/]]) {
    await at("sensei-float-lang").selectOption(code);
    if (n === 0) {
      await p.waitForFunction((t) => document.querySelector('[data-testid="sensei-float-intro"]').innerText !== t, site);
      await at("sensei-float-question").nth(1).click();
    } else {
      await p.locator(`.snf-ask[lang="${code}"] button`).nth(1).click();
    }
    await at("sensei-float-reply").nth(n).waitFor();
    const text = await at("sensei-float-reply").nth(n).innerText();
    ok(script.test(text) && text.includes("MNB-"), `${width}px ${code}: cara mendaftar dijawab dalam bahasanya`);
    ok((await wide(p)) === 0 && (await p.locator(".snf-body").evaluate((e) => e.scrollWidth <= e.clientWidth)), `${width}px ${code}: tanpa geser samping`);
    await p.waitForTimeout(300);
    await shot(p, `bahasa-${code}-${width}`);
    n += 1;
  }
  await at("sensei-float-input").fill("តម្លៃប៉ុន្មាន?");
  await at("sensei-float-send").click();
  await at("sensei-float-reply").nth(n).waitFor();
  ok(/[\u1780-\u17ff]/.test(await at("sensei-float-reply").nth(n).innerText()) && (await at("sensei-float-lang").inputValue()) === "km", `${width}px: ditulis Khmer, dijawab Khmer, dan pilihannya ikut`);
  await p.reload();
  await at("sensei-float-open").click();
  await at("sensei-float-lang").waitFor();
  ok((await at("sensei-float-lang").inputValue()) === "km" && (await p.locator(".snf-panel header p").innerText()).includes("jawaban siap pakai"), `${width}px: bahasa diingat, tampilan situs tetap Indonesia`);
};

const troubles = async () => {
  const p = await context(390, 844, "id");
  await p.route("**/site/sensei/messages", (r) => r.fulfill({ status: 429, json: { error: { code: "rate_limited", message: "x" } } }));
  await p.goto(`${B}/`);
  await p.getByTestId("sensei-float-open").click();
  await p.locator('[data-testid="sensei-float-question"]:enabled').first().click();
  await p.getByRole("alert").filter({ hasText: "Pertanyaannya terlalu cepat" }).waitFor();
  ok((await p.getByTestId("sensei-float-input").inputValue()) !== "", "terlalu cepat dijelaskan dan pertanyaannya tidak hilang");
  await p.route("**/site/sensei", (r) => r.fulfill({ json: { configured: false } }));
  await p.reload();
  await p.getByTestId("sensei-float-open").click();
  await p.getByTestId("sensei-float-off").waitFor();
  ok(await p.getByTestId("sensei-float-input").isDisabled(), "AI mati: keterangan jujur");
};

// Tombol yang hidup (docs/199): titik hijau dan gerakan hanya bila chatnya bisa menjawab, berhenti saat difokuskan
const moves = (p) => p.evaluate(() => [...document.querySelectorAll(".snl")].filter((e) => e.checkVisibility()).flatMap((e) => e.getAnimations({ subtree: true })).filter((a) => a.playState === "running").length);
const live = async () => {
  for (const [path, id, width] of [["/", "sensei-float-open", 1440], ["/", "sensei-float-open", 360], ["/grammar/learn?view=class&tab=board", "class-tool-chat", 1440], ["/grammar/learn?view=class&tab=board", "class-tool-chat", 360]]) {
    const p = await context(width, 800, "id");
    const n = `${id} ${width}px`;
    if (id === "class-tool-chat") ok((await p.request.post(`${B}/api/v1/auth/login`, { headers: { origin: B }, data: { email: "demo@example.com", password: "DemoPass123!" } })).ok(), `${n}: masuk`);
    await p.goto(B + path);
    const box = seen(p, id);
    await box.locator(".snl[data-live]").waitFor();
    await p.waitForTimeout(800); // animasi masuk halaman sempat menggeser tombolnya
    ok((await moves(p)) === 5, `${n}: foto, titik hijau, dan tiga titik bergerak`);
    ok((await box.locator(".snl-dot").isVisible()) && (await inside(p, id)) && (await wide(p)) <= 0, `${n}: titik hijau terlihat, tanpa geser samping`);
    await shot(p, `hidup-${id}-${width}`);
    await p.keyboard.press("Tab");
    await box.focus();
    ok((await moves(p)) === 0, `${n}: berhenti saat difokuskan`);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.evaluate(() => document.activeElement.blur());
    ok((await moves(p)) === 0 && (await box.locator(".snl-dot").isVisible()), `${n}: diam untuk perangkat yang meminta gerakan dikurangi`);
  }
  const p = await context(390, 844, "id");
  let answer = { json: { configured: false } };
  await p.route("**/site/sensei", (r) => r.fulfill(answer));
  for (const why of ["AI mati", "server tidak menjawab"]) {
    const asked = p.waitForResponse("**/site/sensei");
    await p.goto(`${B}/`);
    await asked;
    await p.waitForTimeout(300);
    ok((await moves(p)) === 0 && !(await seen(p, "sensei-float-open").locator(".snl-dot").isVisible()), `${why}: tidak tampil seolah-olah aktif`);
    answer = { status: 500, json: {} };
  }
};

const member = async () => {
  const p = await context(1440, 900, "id");
  const r = await p.request.post(`${B}/api/v1/auth/register`, { data: { email: `float-${Date.now()}@example.com`, password: "Password123", display_name: "Rina" } });
  ok(r.ok(), "akun uji dibuat");
  for (const path of ["/smart-classroom", "/exam", "/my-learning"]) {
    await p.goto(B + path);
    await p.waitForLoadState("networkidle");
    ok((await seen(p, "sensei-float-open").count()) === 1, `tombol tampil sekali di ${path}`);
  }
  await shot(p, "my-learning-1440");
  await seen(p, "sensei-float-open").click();
  await p.locator('[data-testid="sensei-float-question"]:enabled').nth(1).click();
  await seen(p, "sensei-float-reply").waitFor();
  ok((await seen(p, "sensei-float-reply").innerText()).includes("[MOCK]") && (await p.locator(".snf-panel header").innerText()).includes("dijawab AI") && (await seen(p, "sensei-float-next").count()) === 0 && (await seen(p, "sensei-float-lang").count()) === 0, "akun yang masuk tetap dijawab AI");
  await p.keyboard.press("Escape");
  for (const path of ["/kanji/learn", "/practice/reading/library", "/tutor", "/mock-exam/session/00000000-0000-0000-0000-000000000000"]) {
    await p.goto(B + path);
    await seen(p, "app-header").waitFor();
    await p.waitForTimeout(500);
    ok((await seen(p, "sensei-float-open").count()) === 0, `tidak tampil di ${path}`);
  }
};

try {
  await Promise.all([guest(1440, 900)(), guest(360, 740)()]);
  await Promise.all([languages(), answers(1440)(), answers(360)(), troubles(), member(), live(), greeting(), roomTools()]);
  ok(!errors.length, `tanpa galat halaman ${errors}`);
} finally {
  await browser.close();
}
