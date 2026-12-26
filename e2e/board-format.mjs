// E2E docs/100: format papan yang sama untuk semua video. VIDEO_ID=<video berstatus review di database lokal>, isi papannya dikembalikan
// sesudah uji. SHOTS=<folder> menyimpan tangkapan layar.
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
const shot = async (name) => {
  if (!SHOTS) return;
  await page.locator("[data-testid=exv-review] .exp-screen").first().evaluate((e) => { e.style.scrollMarginTop = "110px"; e.scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(600);
  await page.locator("[data-testid=exv-review] .exp-screen").first().screenshot({ path: `${SHOTS}/${name}.png` });
};
const before = await get();
const pattern = before.source.heading.split(/[\s（）()～〜]+/).find((t) => t.length > 1);
const cap = (start, text, role = null, n = null, more = {}) => ({ start, end: start + 1.5, text, note: !!role, role, n, ...more });
const base = [
  cap(1, "Halo semuanya, kita belajar lagi."),
  cap(2, "Bolehkah saya ...?", "meaning", 0),
  cap(3, "Meminta izin dengan sopan", "text", 1),
  cap(4, "Kepada guru, atasan, atau orang yang belum akrab", "when", 2),
  cap(5, "動詞て形 ＋ もいいですか", "form", 3),
  cap(5, "名詞 ＋ でもいいですか", "form", 3),
  cap(6, "1グループ: う・つ・る → って", "group", 4),
  cap(6, "撮る→撮って", "change", 5),
  cap(7, "2グループ: る → て", "group", 6),
  cap(7, "食べる→食べて", "change", 7),
  cap(8, "3グループ", "group", 8),
  cap(8, "する→して", "change", 9),
  cap(9, `ここで写真を撮っ${pattern}。`, "example", 10),
  cap(11, "窓を開け＿＿＿＿。", "quiz", 11),
  cap(13, pattern, "key", 12),
  cap(2, "", "art", null, { art: { kind: "camera", of: null, w: 110, h: 88, turn: 0, strokes: [] } }),
];
await put({ scenes: before.scenes, captions: base });
const open = async () => {
  await page.goto(`${B}/course/add-material?section=explainer`);
  await page.locator("[data-testid=exv-open]", { hasText: before.title }).first().waitFor();
  const rows = page.locator("[data-testid=exv-open]", { hasText: before.title });
  for (let i = 0, n = await rows.count(); i < n; i++) {
    if (i) await page.click("[data-testid=exv-back]");
    await rows.nth(i).click();
    await page.waitForSelector("[data-testid=exv-review]");
    await page.waitForTimeout(500);
    if (await page.locator("[data-testid=exv-editor] textarea", { hasText: "Halo semuanya, kita belajar lagi." }).count()) return;
  }
  throw new Error("video uji tidak ditemukan");
};
const look = () => page.evaluate(() => {
  const b = document.querySelector("[data-testid=exv-review] .exb"), r = b.getBoundingClientRect(), face = document.querySelector("[data-testid=exv-review] .exp-sensei").getBoundingClientRect();
  const parts = [...b.querySelectorAll(".exb-show, .exb-hero")].map((e) => [e, e.getBoundingClientRect()]);
  return {
    labels: [...b.querySelectorAll(".exb-label")].map((e) => e.textContent),
    hidden: parts.filter(([, q]) => q.right > r.right || (q.right > face.left + face.width * 0.12 && q.bottom > face.top + 4)).map(([e]) => e.textContent || "gambar"),
    scroll: b.scrollHeight - b.clientHeight,
    letter: Math.round(parseFloat(getComputedStyle(b.querySelector(".exb-sheet")).fontSize) * 10) / 10,
  };
});
const ORDER = "使い方,いつ,作り方,例文,練習";
try {
  await open();
  let v = await look();
  ok(v.labels.join() === ORDER, `urutan bagian tetap: ${v.labels.join(" ")}`);
  ok(await page.locator("[data-testid=exv-review] .exb-mark").count() === 5 && await page.locator("[data-testid=exb-art][data-kind=camera]").isVisible(), "tiap bagian punya gambar kapur, sketsa materi di samping judul");
  ok(await page.evaluate(() => [...document.querySelectorAll("[data-testid=exv-review] .is-example [data-c], [data-testid=exv-review] .is-example span span, [data-testid=exv-review] .is-example .exb-show *")].some((e) => getComputedStyle(e).color === "rgb(247, 228, 99)")), "pola berwarna kuning di contoh kalimat");
  ok(await page.locator("[data-testid=exv-review] .exb-formula").count() === 2 && await page.locator("[data-testid=exv-review] .exb-formula b.is-verb, [data-testid=exv-review] .exb-formula b.is-noun").count() === 2, "rumus satu baris per jenis kata, bagiannya di dalam kotak");
  ok(!(await page.locator("[data-testid=exv-review] .exb-key").innerText()).includes(pattern.slice(0, 2)), "jawaban soal belum terlihat");
  for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(600);
    v = await look();
    ok(!v.hidden.length && v.scroll < 2 && v.labels.join() === ORDER && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `rapi di ${w}: tinggi huruf ${v.letter}px, sisa gulir ${v.scroll}px ${v.hidden}`);
    await shot(`format-${w}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click("[data-testid=exb-reveal]");
  ok((await page.locator("[data-testid=exv-review] .exb-key").textContent()).length > 3, "jawaban terbuka setelah diminta");

  // Diputar: soal muncul dulu, jawabannya sesudah kalimatnya selesai diucapkan
  await page.click("[data-testid=explainer-start]");
  await page.waitForFunction(() => document.querySelector("[data-testid=explainer-video-player]")?.getAttribute("data-playing") === "true" && !document.querySelector("[data-testid=exv-review] .exb-key.is-on"));
  await page.waitForFunction(() => document.querySelector(".exb-quiz-on, [data-testid=exv-review] .is-quiz p:first-child .is-on"), null, { timeout: 60000 });
  ok(await page.locator("[data-testid=exv-review] .exb-key.is-on").count() === 0, "saat soal muncul, jawabannya belum");
  await page.waitForFunction(() => document.querySelector("[data-testid=exv-review] .exb-key.is-on"), null, { timeout: 60000 });
  await shot("format-putar-1440");
  await page.click("[data-testid=explainer-video-player] button[aria-label=Jeda]").catch(() => undefined);

  // Sketsa bisa digeser dan diganti di editor
  await page.reload();
  await open();
  await page.click("[data-testid=exw-open]");
  const art = page.locator("[data-testid=exb-art]");
  await art.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
  const rest = () => page.locator("[data-testid=exb-item]").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)].join(); }).join("|"));
  const [at, still] = [await art.boundingBox(), await rest()];
  await page.mouse.move(at.x + at.width * 0.5, at.y + at.height * 0.265); await page.mouse.down(); await page.mouse.move(at.x + at.width * 0.5 - 120, at.y + at.height * 0.265 + 12, { steps: 6 }); await page.mouse.up();
  const to = await art.boundingBox();
  ok(Math.abs(to.x - at.x + 120) < 8 && Math.abs(to.width - at.width) < 3, `sketsa bisa digeser (${Math.round(to.x - at.x)}, ${Math.round(to.y - at.y)})`);
  ok(await rest() === still, "tulisan lain tidak bergeser");
  await page.click("[data-testid=exw-shapes]");
  await page.click("[data-testid=exw-shape-heart]");
  ok(await art.count() === 2, "gambar siap pakai bisa ditambahkan");
  await shot("format-edit-1440");
  const [saved] = await Promise.all([page.waitForResponse((r) => r.request().method() === "PATCH"), page.click("[data-testid=exw-save]")]);
  const x = await saved.json();
  ok(saved.ok() && x.source.board_layout === 2 && x.captions.filter((c) => c.art).map((c) => c.art.kind).sort().join() === "camera,heart", "sketsa tersimpan, format papannya tetap");
  ok(errors.length === 0, `tanpa error halaman ${errors.join(" | ")}`);
} finally {
  await put({ scenes: before.scenes, captions: before.captions });
  await browser.close();
}
