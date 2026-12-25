// E2E Add Material (docs/50): tombol Tambah Materi di kelas -> /course/add-material dengan konteks kelas, Create manually
// (template Grammar) -> Simpan draft (upload .txt lewat pipeline dokumen + process) -> status nyata dari backend ->
// Publish hanya bila backend mengizinkan. Akun learner ditolak di UI dan API (403). Tidak ada teks merah.
// Butuh akun admin (E2E_EMAIL) dan akun learner (E2E_LEARNER_EMAIL, opsional).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.E2E_EMAIL || "demo@example.com";
const PASSWORD = process.env.E2E_PASSWORD || "DemoPass123!";
const SHOTS = process.env.SHOTS_DIR || "";
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };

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
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "id-ID" });
const page = await login(ctx, EMAIL, PASSWORD);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto(`${B}/course/introduce-to-japanese/class?lesson=h2`);
await page.click("[data-testid=class-add-material]");
await page.waitForURL(/\/course\/add-material\?program=foundation&course=intro&class=hiragana&module=m2&lesson=h2/);
await page.waitForSelector("[data-testid=add-material]");
ok(await page.locator("[data-testid=am-access]").isVisible(), "label Teacher & Official");
ok((await page.locator("[data-testid=am-lesson]").inputValue()) === "h2", "konteks pertemuan dari kelas");
ok((await page.locator("[data-testid=am-level]").inputValue()) === "5", "level awal Foundation N5");
ok((await page.locator("[data-testid=class-tab-material]:visible").getAttribute("aria-selected")) === "true", "tab Materi aktif");
ok(await page.locator("[data-testid=am-publish]").isDisabled(), "Publish terkunci sebelum draft");
for (const tool of ["participants", "materials", "assignments"]) {
  await page.click(`[data-testid=class-tool-${tool}]`);
  await page.waitForSelector("[data-testid=class-drawer]");
  await page.click("[data-testid=class-drawer-close]");
}
await page.click("[data-testid=class-tool-chat]");
ok(await page.locator("[data-testid=class-chat-panel]").isVisible(), "chat terbuka saat diklik");
await page.click("[data-testid=class-tool-chat]");

// Validasi: simpan tanpa isi -> daftar yang kurang
await page.click("[data-testid=am-method-manual]");
await page.click("[data-testid=am-template-grammar]");
await page.click("[data-testid=am-save-draft]");
ok((await page.locator("[data-testid=am-notice]").innerText()).length > 0, "pesan field wajib");
await page.fill("[data-testid=am-title]", `E2E Grammar ${Date.now()}`);
await page.fill("[data-testid=am-objectives]", "Memahami pola 〜ています\nMemakai pola dalam kalimat");
await page.fill("[data-testid=am-block-pattern]", "〜ています");
await page.fill("[data-testid=am-block-explanation]", "Pola ini menyatakan kegiatan yang sedang berlangsung.");
await page.fill("[data-testid=am-block-examples]", "毎日日本語を勉強しています。\n今、雨が降っています。");
await page.fill("[data-testid=am-block-questions]", "問1 今、雨が（　）。\nA. 降ります  B. 降っています  C. 降りました\n答え：B");
ok(await page.locator("[data-testid=am-pv-objective]").isVisible(), "preview tujuan belajar");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/add-material-desktop-manual.png`, fullPage: true });
await page.check("[data-testid=am-rights]");
await page.click("[data-testid=am-save-draft]");
await page.waitForURL(/item=/, { timeout: 60000 });
await page.waitForSelector("[data-testid=am-status]");
const stage0 = await page.locator("[data-testid=am-stage]").innerText();
console.log("  stage awal:", stage0);
await page.waitForFunction(() => !["uploaded", "processing"].includes(document.querySelector("[data-testid=am-stage]")?.getAttribute("data-stage") ?? "uploaded"), null, { timeout: 120000 });
const stage = await page.locator("[data-testid=am-stage]").getAttribute("data-stage");
console.log("  stage akhir:", stage);
await page.waitForTimeout(1500);
const publishDisabled = await page.locator("[data-testid=am-publish]").isDisabled();
if (!publishDisabled) {
  await page.click("[data-testid=am-publish]");
  await page.waitForSelector("[data-testid=am-notice]");
  console.log("  publish:", await page.locator("[data-testid=am-notice]").innerText());
} else {
  ok(await page.locator("[data-testid=am-blocking]").isVisible() || stage !== "ready_to_publish", "Publish terkunci dengan alasan dari backend");
}
// Reload: status tetap terbaca dari ?item=
await page.reload();
await page.waitForSelector("[data-testid=am-status]");
ok(true, "status draft tetap ada setelah reload");
if (SHOTS) await page.screenshot({ path: `${SHOTS}/add-material-desktop-draft.png`, fullPage: true });

// Teks merah dilarang
const red = await page.evaluate(() => {
  const bad = [];
  for (const el of document.querySelectorAll("[data-testid=add-material] *")) {
    if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number);
    if (r > 150 && g < 90 && b < 90) bad.push(el.textContent.trim().slice(0, 40));
  }
  return bad;
});
ok(red.length === 0, `tidak ada teks merah ${red.join(" | ")}`);

// Mobile 390
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "id-ID" });
const mp = await login(m, EMAIL, PASSWORD);
await mp.goto(`${B}/course/add-material?program=jft&course=jft&class=grammar`);
await mp.waitForSelector("[data-testid=add-material]");
ok((await mp.locator("[data-testid=am-level]").inputValue()) === "4", "JFT level awal N4");
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok(overflow <= 1, `tanpa scroll horizontal di 390 px (${overflow})`);
if (SHOTS) await mp.screenshot({ path: `${SHOTS}/add-material-mobile.png`, fullPage: true });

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
