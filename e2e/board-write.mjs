// E2E docs/88, docs/98: tulisan papan video HeyGen diubah langsung di papan saat admin meninjau hasil pencocokan.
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
  await page.locator("[data-testid=exv-open]", { hasText: before.title }).first().waitFor();
  const rows = page.locator("[data-testid=exv-open]", { hasText: before.title });
  for (let i = 0, n = await rows.count(); i < n; i++) {
    if (i) await page.click("[data-testid=exv-back]");
    await rows.nth(i).click();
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
  await page.keyboard.press("Escape");
  await page.locator("[data-testid=exw-add]").click();
  await page.fill("[data-testid=exb-write]", "Lebih sopan: ～てもよろしいですか");
  await page.selectOption("[data-testid=exw-place]", "points");
  await items.filter({ hasText: "Dipakai" }).click();
  await page.click("[data-testid=exw-remove]");
  await items.filter({ hasText: "Golongan 1" }).click();
  await page.fill("[data-testid=exb-write]", "Kelompok 1");
  await page.keyboard.press("Enter");
  const fits = () => page.evaluate(() => { const b = document.querySelector("[data-testid=exv-review] .exb"), r = b.getBoundingClientRect(), p = parseFloat(getComputedStyle(b).paddingBottom); return [...b.querySelectorAll(".exb-show")].every((e) => e.getBoundingClientRect().bottom <= r.bottom - p + 2); });
  // Geser, warna, simbol, sketsa (docs/98)
  const stage = page.locator("[data-testid=exb-stage]");
  await stage.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const boxes = (sel) => page.locator(sel).evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [e.textContent, Math.round(r.x), Math.round(r.y)].join("|"); }));
  const dragBy = async (loc, dx, dy) => { const r = await loc.boundingBox(); const [x, y] = [r.x + Math.min(20, r.width / 2), r.y + r.height / 2]; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up(); };
  const photo = items.filter({ hasText: "写真" });
  const others = (l) => l.filter((t) => !t.includes("写"));
  const stay = others(await boxes("[data-testid=exb-item]"));
  const from = await photo.boundingBox();
  await dragBy(photo, 322, -72);
  const to = await page.locator(".exb-stage > .is-free", { hasText: "写真" }).boundingBox();
  ok(Math.abs(to.x - from.x - 322) < 8 && Math.abs(to.y - from.y + 72) < 8 && Math.abs(to.height - from.height) < 3, `tulisan mengikuti seretan dan besarnya tetap (${Math.round(to.x - from.x)}, ${Math.round(to.y - from.y)})`);
  ok(JSON.stringify(others(await boxes("[data-testid=exb-item]"))) === JSON.stringify(stay), "tulisan lain tidak ikut bergeser");
  await page.click("[data-testid=exw-color-pink]");
  await items.filter({ hasText: "ここ" }).click();
  await page.locator("[data-testid=exb-write]").evaluate((e) => { e.focus(); e.setSelectionRange(3, 11); });
  await page.waitForTimeout(400);
  ok((await page.getByRole("button", { name: "Kosakata", exact: true }).count()) === 0, "menu Favorit tidak muncul saat huruf disorot untuk diwarnai");
  await page.click("[data-testid=exw-color-green]");
  await page.keyboard.press("Enter");
  await dragBy(page.locator("[data-testid=exb-label-title]"), 90, 0);
  await page.click("[data-testid=exw-shapes]");
  await shot("papan-6-simbol-1440", "[data-testid=exv-review] .exp-screen");
  await page.click("[data-testid=exw-shape-circle]");
  const art = page.locator("[data-testid=exb-art]");
  const ring = await art.boundingBox();
  await page.mouse.move(ring.x + ring.width, ring.y + ring.height); await page.mouse.down(); await page.mouse.move(ring.x + ring.width + 60, ring.y + ring.height - 10, { steps: 4 }); await page.mouse.up();
  const wide = await art.boundingBox();
  ok(wide.width > ring.width + 40, "ukuran simbol diubah dari sudutnya");
  const goal = await page.locator(".exb-stage > .is-free", { hasText: "写真" }).boundingBox();
  await page.mouse.move(wide.x + wide.width / 2, wide.y + 1); await page.mouse.down(); await page.mouse.move(goal.x + goal.width / 2, goal.y - 3, { steps: 8 }); await page.mouse.up();
  await page.click("[data-testid=exw-pen]");
  await page.click("[data-testid=exw-color-blue]");
  const st = await stage.boundingBox();
  for (const off of [0, 9]) { await page.mouse.move(st.x + 470, st.y + 272 + off); await page.mouse.down(); for (let i = 1; i <= 30; i++) await page.mouse.move(st.x + 470 + i * 5, st.y + 272 + off + Math.sin(i / 2) * 6); await page.mouse.up(); }
  ok((await art.count()) === 2, "dua goresan sewarna menjadi satu sketsa");
  await page.click("[data-testid=exw-back]");
  await page.click("[data-testid=exw-pen]");
  ok((await art.count()) === 2, "satu langkah diurungkan tanpa menghapus sketsa");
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
  const photoCap = find("写真")[0];
  ok(photoCap.look.x > 0 && photoCap.look.color === "pink" && !photoCap.note, "tempat dan warna tersimpan tanpa mengubah ucapan");
  ok(find("Bolehkah saya duduk")[0].look.marks[0].color === "green", "warna sebagian kata tersimpan");
  const arts = x.captions.filter((c) => c.art);
  ok(arts.map((c) => c.art.kind).sort().join() === "circle,label,pen" && arts.find((c) => c.art.kind === "circle").start === photoCap.start, `simbol, sketsa, dan judul tersimpan, lingkaran muncul bersama tulisannya (${arts.map((c) => [c.art.kind, c.start])})`);
  ok(find("よろしい")[0]?.role === "points" && !x.captions.some((c) => !c.art && !c.text.trim()), "catatan baru tersimpan, tulisan kosong dibuang");
  ok(!find("Dipakai untuk")[0].role && find("Kelompok 1")[0].n === 10, "tulisan dihapus dari papan, urutan tabel tetap");
  ok(x.status === before.status, "status video tidak berubah");
  await page.click("[data-testid=exw-close]");
  // Yang dilihat siswa: susunannya sama di komputer dan ponsel, dan tidak menutupi Sensei
  const view = () => page.evaluate(() => {
    const st = document.querySelector("[data-testid=exv-review] .exb-stage"), r = st.getBoundingClientRect(), s = r.width / 780;
    const face = document.querySelector("[data-testid=exv-review] .exp-sensei").getBoundingClientRect(), b = st.closest(".exb").getBoundingClientRect();
    const all = [...st.querySelectorAll("[data-item]:not(.is-ghost)")].map((e) => [e, e.getBoundingClientRect()]);
    return {
      at: all.map(([, q]) => [Math.round((q.x - r.x) / s), Math.round((q.y - r.y) / s)]),
      out: all.filter(([, q]) => q.right > b.right || q.bottom > b.bottom || (q.right > face.left + face.width * 0.12 && q.bottom > face.top + 4)).map(([e]) => e.textContent || e.dataset.kind),
      letter: Math.round(27.2 * s * 10) / 10,
    };
  });
  await page.waitForTimeout(600);
  const big = await view();
  await shot("papan-7-siswa-1440", "[data-testid=exv-review] .exp-screen");
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(700);
    const small = await view();
    ok(small.at.every(([a, c], i) => Math.abs(a - big.at[i][0]) < 4 && Math.abs(c - big.at[i][1]) < 4), `susunan sama di ${w}, tinggi huruf ${small.letter}px (komputer ${big.letter}px)`);
    ok(!small.out.length && !big.out.length, `tidak menutupi Sensei dan tidak keluar papan di ${w} ${small.out} ${big.out}`);
    await shot(`papan-8-siswa-${w}`, "[data-testid=exv-review] .exp-screen");
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  ok((await items.count()) === 0 && (await page.locator("[data-testid=exw-open]").isVisible()), "Selesai edit kembali ke pemutar");
  ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
} finally {
  await put({ scenes: before.scenes, captions: before.captions });
  await browser.close();
}
