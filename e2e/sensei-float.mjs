// E2E chat mengambang マナビ先生 (docs/124): tamu bertanya dari beranda, komputer dan ponsel, tiga bahasa, dan halaman tanpa tombol.
// Tamu dijawab dari jawaban siap pakai tanpa AI (docs/201), akun yang masuk dijawab AI. Butuh backend dengan AI_PROVIDER=mock.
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

const GREETING = ["おはよう。。。！", "元気なの？", "これから、一緒に勉強しようや！", "何か手伝いできることはあるの？"];
// Sapaan beranda (docs/199): ditahan saat disorot, diputar lagi setiap situs dibuka, dan berhenti setelah ditutup
const greeting = async () => {
  const p = await context(1440, 900, "en");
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
  const q = await context(360, 740, "id");
  await q.route("**/site/sensei", (r) => r.fulfill({ json: { configured: false } }));
  await q.goto(`${B}/`);
  await q.waitForTimeout(2500);
  ok((await seen(q, "sensei-greeting").count()) === 0, "AI mati: Sensei tidak menyapa");
  const h = await context(390, 844, "id");
  await h.goto(`${B}/smart-classroom`);
  await seen(h, "sensei-float-hello").waitFor();
  ok((await seen(h, "sensei-greeting").count()) === 0, "halaman lain: sapaan kecil yang lama, sekali saja");
};

const guest = (width, height) => async () => {
  const p = await context(width, height);
  const at = (id) => seen(p, id);
  const n = `${width}px`;
  await p.goto(`${B}/`);
  await at("sensei-float-open").waitFor();
  const b = await at("sensei-float-open").boundingBox();
  ok(b.x + b.width > width - 40 && b.y + b.height > height - 40 && (await inside(p, "sensei-float-open")), `${n}: tombol di pojok kanan bawah`);
  for (const [i, text] of GREETING.entries()) {
    await at("sensei-greeting").filter({ hasText: text }).waitFor({ timeout: 6000 });
    ok((await at("sensei-greeting").count()) === 1 && (await at("sensei-float-hello").count()) === 0 && (await inside(p, "sensei-greeting")) && (await seen(p, "sensei-greeting").boundingBox()).x >= 15 && (await wide(p)) === 0, `${n}: kalimat ${i + 1} terlihat utuh: ${text}`);
    await p.waitForTimeout(400);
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
  ok((await at("sensei-float-hello").count()) === 0, `${n}: sapaan hanya sekali`);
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
  ok((await seen(p, "sensei-float-reply").innerText()).includes("[MOCK]") && (await p.locator(".snf-panel header").innerText()).includes("dijawab AI") && (await seen(p, "sensei-float-next").count()) === 0, "akun yang masuk tetap dijawab AI");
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
  await Promise.all([languages(), troubles(), member(), live(), greeting()]);
  ok(!errors.length, `tanpa galat halaman ${errors}`);
} finally {
  await browser.close();
}
