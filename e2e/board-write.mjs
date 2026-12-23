// E2E docs/88: tulisan papan video HeyGen diubah langsung di papan saat admin meninjau hasil pencocokan.
// VIDEO_ID=<video berstatus review di database lokal>. Isi papannya diganti data uji, lalu dikembalikan. SHOTS=<folder> menyimpan tangkapan layar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, VIDEO_ID } = process.env;
if (!VIDEO_ID) throw new Error("VIDEO_ID wajib diisi");
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
page.on("pageerror", (e) => errors.push(String(e)));
await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("[data-testid=auth-submit]");
await page.waitForURL((u) => !u.pathname.startsWith("/login"));
const url = `${B}/api/v1/admin/explainer-videos/${VIDEO_ID}`;
const get = async () => (await page.request.get(url)).json();
const put = async (body) => { const r = await page.request.patch(url, { data: body }); if (!r.ok()) throw new Error(`${r.status()} ${await r.text()}`); };
const shot = async (name, sel) => {
  if (!SHOTS) return;
  await page.locator(sel).first().evaluate((e) => { e.style.scrollMarginTop = "110px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const before = await get();
const cap = (start, text, role = null, n = null) => ({ start, end: start + 1.5, text, note: false, role, n });
await put({
  scenes: before.scenes,
  captions: [
    cap(1, "Halo semuanya, kita belajar lagi."),
    cap(3, "Dipakai untuk meminta izin.", "text"),
    cap(5, "Kata kerja bentuk て ＋ もいいですか", "form"),
    cap(7, "Golongan 1", "group", 10),
    cap(8, "書く → 書いて", "change", 11),
    cap(9, "Golongan 2", "group", 12),
    cap(10, "食べる → 食べて", "change", 13),
    cap(12, "ここに座ってもいいですか。", "example"),
    cap(15, "写真を撮ってもいいですか。", "example"),
  ],
});
try {
  await page.goto(`${B}/course/add-material?section=explainer`);
  await page.locator("[data-testid=exv-items] button", { hasText: before.title }).first().waitFor();
  for (const b of await page.locator("[data-testid=exv-items] button", { hasText: before.title }).all()) {
    await b.click();
    await page.waitForSelector("[data-testid=exv-review]");
    await page.waitForTimeout(500);
    if (await page.locator("[data-testid=exv-editor] textarea", { hasText: "Halo semuanya, kita belajar lagi." }).count()) break;
  }
  await page.waitForSelector("[data-testid=exw-open]");
  await page.click("[data-testid=exw-open]");
  const items = page.locator("[data-testid=exb-item]");
  ok((await items.count()) === 8, "semua poin papan tampil dan bisa diklik, ucapan pembuka tidak ikut");
  await shot("papan-1-buka-1440", "[data-testid=exv-review] .exp-screen");

  // Ubah tulisan di tempatnya
  await items.filter({ hasText: "ここ" }).click();
  await page.fill("[data-testid=exb-write]", "ここに座ってもいいですか。 (Bolehkah saya duduk di sini?)");
  ok(await page.evaluate(() => { const t = document.querySelector("[data-testid=exb-write]"); return t.scrollHeight <= t.clientHeight + 2 && document.activeElement === t; }), "kotak tulis mengikuti panjang tulisan dan tetap fokus");
  await shot("papan-2-tulis-1440", "[data-testid=exv-review] .exp-screen");
  await page.keyboard.press("Enter");
  ok((await page.locator("[data-testid=exb-write]").count()) === 0, "Enter menyelesaikan tulisan");

  // Urutan, tempat, tulisan baru, hapus
  await items.filter({ hasText: "写真" }).click();
  await page.click("[data-testid=exw-up]");
  const order = await page.locator(".exb-sheet").innerText();
  ok(order.indexOf("写真") < order.indexOf("ここ") || order.replace(/\s/g, "").indexOf("写") < order.replace(/\s/g, "").indexOf("ここ"), "contoh dipindah ke atas");
  await page.locator("[data-testid=exw-add]").click();
  await page.selectOption("[data-testid=exw-place]", "points");
  await page.keyboard.press("Escape");
  await items.first().waitFor();
  await page.locator("[data-testid=exw-add]").click();
  await page.fill("[data-testid=exb-write]", "Lebih sopan: ～てもよろしいですか");
  await page.selectOption("[data-testid=exw-place]", "points");
  await items.filter({ hasText: "Dipakai" }).click();
  await page.click("[data-testid=exw-remove]");
  await items.filter({ hasText: "Golongan 1" }).click();
  await page.fill("[data-testid=exb-write]", "Kelompok 1");
  await page.keyboard.press("Enter");
  const fits = () => page.evaluate(() => { const b = document.querySelector("[data-testid=exv-review] .exb"), r = b.getBoundingClientRect(), p = parseFloat(getComputedStyle(b).paddingBottom); return [...b.querySelectorAll(".exb-show")].every((e) => e.getBoundingClientRect().bottom <= r.bottom - p + 2); });
  await page.waitForTimeout(400);
  ok(await fits(), "tulisan tetap muat di papan");
  await shot("papan-3-hasil-1440", "[data-testid=exv-review] .exp-screen");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  await items.filter({ hasText: "Kelompok 1" }).click();
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "tanpa geser samping di 390");
  await shot("papan-4-390", "[data-testid=exv-review] .exp-screen");
  await shot("papan-5-alat-390", "[data-testid=exw-tools]");
  await page.setViewportSize({ width: 1440, height: 900 });
  const [saved] = await Promise.all([page.waitForResponse((r) => r.request().method() === "PATCH"), page.click("[data-testid=exw-save]")]);
  ok(saved.ok(), "papan tersimpan");
  const x = await get();
  const find = (t) => x.captions.filter((c) => c.text.includes(t));
  ok(find("Bolehkah saya duduk").length === 1 && find("Bolehkah saya duduk")[0].note && find("Bolehkah saya duduk")[0].role === "example", "tulisan baru tersimpan di papan");
  ok(x.captions.some((c) => c.text === "ここに座ってもいいですか。" && !c.note && !c.role), "ucapan aslinya tetap tersimpan tanpa berubah");
  ok(find("よろしい")[0]?.role === "points" && !x.captions.some((c) => !c.text.trim()), "catatan baru tersimpan, tulisan kosong dibuang");
  ok(!find("Dipakai untuk")[0].role && find("Kelompok 1")[0].n === 10, "tulisan dihapus dari papan, urutan tabel tetap");
  ok(x.status === before.status, "status video tidak berubah");
  await page.click("[data-testid=exw-close]");
  ok((await items.count()) === 0 && (await page.locator("[data-testid=exw-open]").isVisible()), "Selesai edit kembali ke pemutar");
  ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
} finally {
  await put({ scenes: before.scenes, captions: before.captions });
  await browser.close();
}
