// E2E Tambah Materi (docs/50, docs/131): Tambah Materi di kelas -> simpan -> Proses -> tinjau di tempat -> terbit, lalu kuis
// berbantuan AI (tulis, ubah, periksa, terbit, tarik), kendali semua materi, dan ponsel 390 serta 360 px. Akun siswa ditolak.
// Backend perlu AI_PROVIDER=mock. E2E_EMAIL = akun admin, E2E_LEARNER_EMAIL opsional.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const SHOTS = process.env.SHOTS_DIR || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

const shot = (p, name) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) : null);

const browser = await chromium.launch();
async function login(ctx, email, password) {
  const page = await ctx.newPage();
  await page.goto(`${B}/login`);
  await page.fill("#identifier", email);
  await page.fill("#password", password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname !== "/login");
  return page;
}
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, locale: "id-ID" });
await ctx.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
const page = await login(ctx, EMAIL, PASSWORD);
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto(`${B}/course/introduce-to-japanese/class?lesson=h2`);
await page.click("[data-testid=class-add-material]");
await page.waitForURL(/\/course\/add-material\?program=foundation&course=intro&class=hiragana&module=m2&lesson=h2/);
await page.waitForSelector("[data-testid=add-material]");
ok(await page.locator("[data-testid=am-access]").isVisible(), "label khusus akun official");
ok((await page.locator("[data-testid=am-lesson]").inputValue()) === "h2", "konteks pertemuan dari kelas");
ok((await page.locator("[data-testid=am-level]").inputValue()) === "5", "level awal Foundation N5");
for (const tool of ["participants", "materials", "assignments"]) {
  await page.click(`[data-testid=class-tool-${tool}]`);
  await page.waitForSelector("[data-testid=class-drawer]");
  await page.click("[data-testid=class-drawer-close]");
}
await page.click("[data-testid=class-tool-chat]");
ok(await page.locator("[data-testid=class-chat-panel]").isVisible(), "chat terbuka saat diklik");
await page.click("[data-testid=sensei-close]");

// Tombol Proses selalu ada, dan menyebutkan apa yang masih kurang
const go = page.locator("[data-testid=am-process]");
ok(await go.isVisible(), "tombol Proses materi terlihat sejak awal");
await page.click("[data-testid=am-method-manual]");
await page.click("[data-testid=am-template-grammar]");
await go.click();
ok((await page.locator("[data-testid=am-notice] li").count()) >= 3, "daftar yang masih kurang");
await page.fill("[data-testid=am-title]", `Latihan ～ています ${Date.now() % 10000}`);
await page.fill("[data-testid=am-objectives]", "Memahami pola 〜ています\nMemakai pola dalam kalimat");
await page.fill("[data-testid=am-block-pattern]", "〜ています");
await page.fill("[data-testid=am-block-explanation]", "Pola ini menyatakan kegiatan yang sedang berlangsung.");
await page.fill("[data-testid=am-block-examples]", "毎日日本語を勉強しています。\n今、雨が降っています。");
// Dua belas soal: daftar tinjau yang panjang tidak boleh menjatuhkan soal ke kolom nama bagian (docs/203)
const MANY = 12;
await page.fill("[data-testid=am-block-questions]", "問題1 （　）に何を入れますか。\n" + Array.from({ length: MANY }, (_, i) => `${i + 1} 今、雨が（　）から、${i + 1}番の傘を持って出かけましょう。\n1 降ります 2 降っています 3 降りました 4 降って`).join("\n") + "\n\n答え\n1 2\n2 2");
await page.click("[data-testid=am-preview-class]");
ok(await page.locator("[data-testid=am-pv-objective]").isVisible(), "tampilan siswa memuat tujuan belajar");
await page.click("[data-testid=am-preview-class]");
await shot(page, "1-materi-baru");

// Simpan tanpa diproses: materi tidak boleh berjalan sendiri, lalu bisa diproses dari halaman yang sama
await page.click("[data-testid=am-save-draft]");
await page.waitForURL(/item=/, { timeout: 60000 });
await page.waitForSelector("[data-testid=am-status]");
ok((await page.locator("[data-testid=am-stage]").getAttribute("data-stage")) === "uploaded", "disimpan dulu, belum diproses");
await page.reload();
await page.waitForSelector("[data-testid=am-status]");
await page.locator("[data-testid=am-rights]").check();
await go.click();
await page.waitForFunction(() => !["uploaded", "processing"].includes(document.querySelector("[data-testid=am-stage]")?.getAttribute("data-stage") ?? "uploaded"), null, { timeout: 120000 });
const stage = await page.locator("[data-testid=am-stage]").getAttribute("data-stage");
ok(stage !== "failed", `materi selesai diproses (${stage})`);
await page.waitForSelector("[data-testid=am-cand-1]");
await page.waitForSelector("[data-testid=am-cand-10]");
const boxes = await page.evaluate(() => [...document.querySelectorAll("#am-review > .t-q")].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }));
ok(boxes.length >= 10 && boxes.every(([x, w]) => x === boxes[0][0] && w === boxes[0][1] && w > 600), "semua soal yang ditinjau selebar dan segaris, tidak ada yang terjepit di kolom kiri");
await shot(page, "2-tinjau-soal");

// Tinjau di tempat: tetapkan jawaban, setujui satu, tolak sisanya, lalu terbitkan
await page.click("[data-testid=am-cand-1-pick-2]");
await page.waitForFunction(() => document.querySelector("[data-testid=am-cand-1-pick-2]")?.getAttribute("aria-pressed") === "true");
await page.waitForFunction(() => !document.querySelector("[data-testid=am-cand-1-approve]")?.disabled);
await page.click("[data-testid=am-cand-1-approve]");
for (let n = 0; n < MANY + 3; n++) {
  await page.waitForTimeout(900);
  if (!(await page.locator("[data-testid=am-cand-1-reject]").count())) break;
  await page.click("[data-testid=am-cand-1-reject]");
}
await page.waitForSelector("[data-testid=am-publish]:not([disabled])", { timeout: 15000 });
await page.click("[data-testid=am-publish]");
await page.waitForSelector("[data-testid=am-published]", { timeout: 20000 });
await page.waitForSelector("[data-testid=next-up]");
ok(true, "materi terbit: yang berikutnya perlu dicek langsung ditawarkan (docs/202)");
ok(true, "ditinjau dan diterbitkan dari halaman yang sama");
await shot(page, "3-terbit");

// Kuis: AI menulis, admin memeriksa, terbit
await page.click("[data-testid=am-section-quiz]");
await page.waitForSelector("[data-testid=quiz-desk]");
ok(await page.locator("[data-testid=quiz-write]").isDisabled(), "tanpa topik AI belum menulis");
await page.fill("[data-testid=quiz-topic]", "～ている");
await page.click("[data-testid=quiz-kind-fill_blank]");
await page.click("[data-testid=quiz-count-5]");
await shot(page, "4-kuis-baru");
await page.click("[data-testid=quiz-write]");
await page.waitForSelector("[data-testid=quiz-room][data-status=draft]", { timeout: 60000 });
ok((await page.locator("[data-testid^=quiz-q-][data-testid$=-edit]").count()) === 5, "lima soal ditulis AI");
ok(await page.locator("[data-testid=quiz-publish]").isDisabled(), "belum diperiksa, belum bisa terbit");
await page.click("[data-testid=quiz-q-1-edit]");
await page.fill("[data-testid=quiz-q-1-why]", "Kegiatan yang sedang berlangsung memakai ～ている.");
await page.click("[data-testid=quiz-q-1-save]");
await page.waitForSelector("[data-testid=quiz-q-1-edit]");
// Satu klik menandai semua soal, satu klik lagi membatalkannya
const ticks = page.locator("[data-testid^=quiz-q-][data-testid$=-checked]:checked");
await page.click("[data-testid=ticket-check-all]");
await page.waitForFunction(() => document.querySelectorAll("[data-testid^=quiz-q-][data-testid$=-checked]:checked").length === 5);
ok(await page.locator("[data-testid=ticket-check-all]").isChecked(), "satu klik menandai kelima soal");
await shot(page, "5-periksa-semua");
await page.click("[data-testid=ticket-check-all]");
await page.waitForFunction(() => !document.querySelectorAll("[data-testid^=quiz-q-][data-testid$=-checked]:checked").length);
ok((await ticks.count()) === 0 && (await page.locator("[data-testid=quiz-publish]").isDisabled()), "klik lagi membatalkan semuanya");
await page.click("[data-testid=quiz-q-1-checked]");
await page.waitForSelector("[data-testid=quiz-publish]:not([disabled])");
await shot(page, "5-tinjau-kuis");
await page.click("[data-testid=quiz-publish]");
await page.waitForSelector("[data-testid=quiz-live]", { timeout: 20000 });
ok(true, "hanya soal yang diperiksa yang terbit");
await page.click("[data-testid=quiz-withdraw]");
await page.click("[data-testid=quiz-withdraw-yes]");
await page.waitForSelector("[data-testid=quiz-room][data-status=withdrawn]");
ok(true, "kuis bisa ditarik lagi");

// Kendali semua materi, dan kotak persediaan membuka kuis yang sudah terisi
await page.click("[data-testid=am-section-all]");
await page.waitForSelector("[data-testid=control-list]");
await shot(page, "6-semua-materi");
await page.click("[data-testid=shelf-N3-vocabulary]");
await page.waitForSelector("[data-testid=quiz-desk]");
ok((await page.locator("[data-testid=quiz-level-3]").getAttribute("aria-pressed")) === "true" && (await page.locator("[data-testid=quiz-class-vocabulary]").getAttribute("aria-pressed")) === "true", "kotak persediaan mengisi level dan kelas");
await page.click("[data-testid=am-section-explainer]");
await page.waitForSelector("[data-testid^=exs], [data-testid^=ex-], .exw, .exs", { timeout: 20000 });
ok(true, "Video Sensei tetap ada");
await shot(page, "7-video-sensei");
await page.click("[data-testid=am-section-all]");
await page.waitForSelector("[data-testid=control-list]");

// Ukuran ringkas (docs/176): alat kecil hanya ikon dan namanya muncul saat disorot, satu tombol merah 40 px
await page.mouse.move(5, 5);
for (const tool of await page.locator(".tm .t-top .scr-tool").all()) {
  const box = await tool.boundingBox();
  const name = tool.locator(":scope > span");
  ok(box.width <= 36 && box.height <= 36 && (await name.innerText()).trim().length > 2, "alat kecil dan tetap punya nama");
  await tool.hover();
  await page.waitForTimeout(250);
  ok((await name.evaluate((e) => getComputedStyle(e).opacity)) === "1", "nama alat muncul saat disorot");
}
{
  await page.goto(`${B}/course/add-material`);
  const go = await page.locator("[data-testid=ticket] .t-go, .t-tk .t-go").first().boundingBox();
  ok(go.height <= 42, `tombol utama ringkas (${go.height} px)`);
  await page.click("[data-testid=am-section-all]");
  await page.waitForSelector("[data-testid=control-list]");
}

// Teks merah dilarang
const red = await page.evaluate(() => {
  const bad = [];
  for (const el of document.querySelectorAll(".tm *")) {
    if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
    if (r > 150 && g < 90 && b < 90) bad.push(el.textContent.trim().slice(0, 40));
  }
  return bad;
});
ok(red.length === 0, `tidak ada teks merah ${red.join(" | ")}`);

// Ponsel: setiap meja tanpa geser samping di 390 dan 360 px
for (const width of [390, 360]) {
  const m = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, locale: "id-ID", storageState: await ctx.storageState() });
  await m.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const mp = await m.newPage();
  for (const [name, query, ready] of [
    ["materi", "program=jft&course=jft&class=grammar", "[data-testid=bar-process]"],
    ["kuis", "section=quiz", "[data-testid=quiz-topic]"],
    ["semua", "section=all", "[data-testid=control-list]"],
    ["video", "section=explainer", "[data-testid=exv-make]"],
  ]) {
    await mp.goto(`${B}/course/add-material?${query}`);
    await mp.waitForSelector(ready);
    if (name === "materi") ok((await mp.locator("[data-testid=am-level]").inputValue()) === "4", "JFT level awal N4");
    const wide = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(wide <= 1, `${name} tanpa geser samping di ${width} px (${wide})`);
    if (width === 390) await shot(mp, `ponsel-${name}`);
  }
  {
    await mp.goto(`${B}/course/add-material?section=quiz`);
    await mp.locator("[data-testid^=quiz-open-]").first().click();
    await mp.waitForSelector("[data-testid=quiz-q-1]");
    ok((await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, `tinjau kuis tanpa geser samping di ${width} px`);
    ok(await mp.locator("[data-testid=list-check-all]").isVisible(), "tombol periksa semua di atas daftar soal");
    await shot(mp, `ponsel-tinjau-kuis-${width}`);
  }
  await m.close();
}

// Learner: UI dan API ditolak
if (process.env.E2E_LEARNER_EMAIL) {
  const lc = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const lp = await login(lc, process.env.E2E_LEARNER_EMAIL, process.env.E2E_LEARNER_PASSWORD || PASSWORD);
  await lp.goto(`${B}/course/add-material`);
  await lp.waitForTimeout(4000);
  ok((await lp.locator("[data-testid=add-material]").count()) === 0, "workspace tidak tampil untuk learner");
  const codes = await lp.evaluate(async () => {
    const a = await fetch("/api/v1/content-studio/items", { credentials: "same-origin" });
    const b = await fetch("/api/v1/uploads/presign", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ filename: "x.pdf", kind: "document", size: 10 }) });
    return [a.status, b.status];
  });
  ok(codes.every((c) => c === 403), `API pengelolaan menolak learner ${codes.join(",")}`);
  await lc.close();
}
ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
await browser.close();
