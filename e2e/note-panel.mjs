// E2E panel catatan di samping papan (docs/186): ikon Catat, panelnya berdampingan atau di bawah papan, pensil, telapak tangan, gulung
// dua jari, Urungkan, dan catatan yang sama dengan tab Catatan. Videonya contoh buatan tes (route). Butuh backend STUDENT_PORTAL_GATE=false.
// ONLY=1440, 1180, 820, 390, atau 360 menjalankan satu lebar saja. OUT=folder menyimpan gambarnya.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.env.OUT || "";
if (OUT) mkdirSync(OUT, { recursive: true });
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const clip = readFileSync(new URL("./fixtures/sensei.webm", import.meta.url));
const cap = (start, text, role, note = false) => ({ start, end: start + 2, text, tokens: [], big: false, note, role, n: null, ai: null, look: null, art: null });
const captions = [
  cap(0, "Bolehkah saya ...?", "meaning", true),
  cap(1, "Pola ini dipakai saat kamu meminta izin.", "text"),
  cap(2, "動詞て形 ＋ もいいですか", "form", true),
  cap(3, "1グループ：使う → 使って", "group", true),
  cap(4, "2グループ：食べる → 食べて", "group", true),
  cap(5, "ここで写真を撮ってもいいですか。", "example"),
];
const source = { kind: "grammar", title: "〜てもいいですか", level: "N4", heading: "〜てもいいですか", heading_tokens: [{ s: "〜てもいいですか" }], reading: null, meaning: { id: "Bolehkah saya ...?", en: "May I ...?" }, formation: null, facts: [], text: "", examples: [{ ja: "ここで写真を撮ってもいいですか。", tokens: [], id: "Bolehkah saya memotret di sini?", en: "May I take a photo here?" }], similar: [], questions: [] };
const video = (key) => ({ id: "11111111-1111-4111-8111-111111111111", key, title: source.title, lang: "id", source, scenes: [{ kind: "pattern", start: 0, ref: null, focus_option: null, order: [], points: [], say: { id: "", ja: "", en: "" }, say_tokens: [] }], captions, width: 470, height: 480, duration: 30, keyed: true, voice: null });
const browser = await chromium.launch();

const run = async (width, height) => {
  const under = height > width;
  const c = await browser.newContext({ viewport: { width, height }, locale: "id-ID", timezoneId: "Asia/Jakarta", reducedMotion: "reduce", hasTouch: width < 1200, extraHTTPHeaders: { origin: B }, deviceScaleFactor: OUT ? 2 : 1 });
  c.setDefaultTimeout(30000);
  await c.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  const errors = [];
  ok((await c.request.post(`${B}/api/v1/auth/register`, { data: { email: `catat-${width}-${Date.now()}@example.com`, password: "DemoPass123!", display_name: "Budi" } })).ok(), `akun baru (${width}px)`);
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  const json = (body) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  const key = (r) => new URL(r.request().url()).searchParams.getAll("key").at(-1);
  await p.route(/\/study\/explainers\?/, (r) => r.fulfill(json([])));
  await p.route(/\/study\/explainers\/videos\?/, (r) => r.fulfill(json([video(key(r))])));
  await p.route(/\/study\/explainers\/version\?/, (r) => r.fulfill(json({ version: "v1" })));
  await p.route(/\/study\/explainers\/videos\/[^/]+\/url/, (r) => r.fulfill(json({ url: `${B}/e2e-sensei.webm`, expires_in: 3600 })));
  await p.route("**/e2e-sensei.webm", (r) => {
    const range = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range ?? "");
    const from = range ? Number(range[1]) : 0;
    const to = range?.[2] ? Number(range[2]) : clip.length - 1;
    return r.fulfill({ status: range ? 206 : 200, headers: { "content-type": "video/webm", "accept-ranges": "bytes", ...(range ? { "content-range": `bytes ${from}-${to}/${clip.length}` } : {}) }, body: clip.subarray(from, to + 1) });
  });
  const at = (id) => p.getByTestId(id).filter({ visible: true });
  const shot = async (n) => OUT && p.screenshot({ path: `${OUT}/${n}-${width}.png` });
  const cdp = await c.newCDPSession(p);
  const saved = async () => {
    await p.waitForTimeout(1300);
    const key = await p.evaluate(() => performance.getEntriesByType("resource").map((x) => x.name).filter((x) => x.includes("/study/notes/one?key=")).at(-1));
    const text = await (await c.request.get(key)).text();
    return (text ? JSON.parse(text) : null)?.page.drawing ?? [];
  };
  const paper = () => p.locator(".is-note .avc-paper").boundingBox();
  const pencil = async (points) => {
    const b = await paper();
    const send = (type, [x, y], buttons) => cdp.send("Input.dispatchMouseEvent", { type, x: b.x + x, y: b.y + y, button: type === "mouseMoved" ? "none" : "left", buttons, clickCount: 1, pointerType: "pen" });
    await send("mousePressed", points[0], 1);
    for (const x of points.slice(1)) await send("mouseMoved", x, 1);
    await send("mouseReleased", points.at(-1), 0);
  };
  const touch = async (frames) => {
    const b = await paper();
    for (const [i, f] of frames.entries()) await cdp.send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints: f.map(([x, y], id) => ({ x: b.x + x, y: b.y + y, id })) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  /** Papan dan kertasnya sama-sama terlihat, kertas sampai bawah panel. */
  const layout = async (what) => {
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const [main, panel, sheet, canvas] = [r(".scr-main"), r(".is-note"), r(".is-note .avc-paper"), document.querySelector(".is-note canvas")];
      return { main, panel, gap: panel.bottom - sheet.bottom, sheet, ratio: canvas.width / canvas.height - canvas.clientWidth / canvas.clientHeight, side: document.documentElement.scrollWidth - innerWidth, y: scrollY };
    });
    ok(m.side <= 0, `${width}px ${what}: tanpa geser samping`);
    ok(under ? m.panel.top >= m.main.bottom - 1 : m.panel.left >= m.main.right - 1, `${width}px ${what}: panel ${under ? "di bawah" : "di samping"} papan, papannya tidak tertutup (${Math.round(m.main.width)} x ${Math.round(m.main.height)})`);
    ok(m.gap >= 8 && m.gap <= 24 && m.sheet.height >= (what === "catatan ketik" ? 90 : 120), `${width}px ${what}: kertas sampai bawah, tinggi ${Math.round(m.sheet.height)}px, sisa ${Math.round(m.gap)}px`);
    ok(m.panel.bottom + m.y <= height + 60, `${width}px ${what}: papan dan panel muat satu layar (${Math.round(m.panel.bottom + m.y)} dari ${height})`);
    ok(Math.abs(m.ratio) < 0.01, `${width}px ${what}: coretan tidak melar`);
    const cut = await p.evaluate(() => [...document.querySelectorAll(".is-note :is(button, .scr-freelabel)")].filter((e) => { const r = e.getBoundingClientRect(); const o = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e.scrollWidth > e.clientWidth + 1 || r.right > innerWidth || !(o && (e.contains(o) || o.contains(e))); }).map((e) => e.textContent || e.title));
    ok(!cut.length, `${width}px ${what}: tombol panel utuh dan tidak bertumpuk ${cut}`);
  };

  await p.goto(`${B}/grammar/learn?view=class&tab=board&level=5`);
  await at("class-tool-note").waitFor();
  await p.waitForTimeout(700);
  await at("class-tool-note").click();
  await at("note-panel").waitFor();
  await p.waitForFunction(() => !document.querySelector("[data-testid=note-drawing-undo]") || document.querySelector(".is-note [data-testid=note-save]"));
  ok(await at("note-save").isDisabled(), `${width}px: kertas kosong belum bisa disimpan`);
  await layout("Smartboard");
  await shot("papan");

  // Pensil langsung menulis, jari sesudahnya hanya menggulung
  if (width < 1200) {
    await touch([[[30, 40]], [[60, 60]], [[90, 40]]]);
    ok((await saved()).length === 1, `${width}px: jari menulis selama pensil belum dipakai`);
    await touch([[[30, 60], [90, 60]], [[30, 50], [90, 50]], [[30, 40], [90, 40]]]);
    ok((await saved()).length === 1, `${width}px: dua jari tidak mencoret`);
  }
  const before = (await saved()).length;
  await pencil([[20, 20], [60, 24], [110, 20]]);
  await pencil([[60, 30], [62, 70], [58, 100]]);
  ok((await saved()).length === before + 2, `${width}px: pensil langsung menulis`);
  if (width < 1200) {
    await touch([[[120, 90]], [[150, 100]]]);
    await p.waitForTimeout(800);
    await touch([[[120, 90]], [[150, 100]]]);
    ok((await saved()).length === before + 2, `${width}px: telapak tangan dan jari tidak ikut mencoret sesudah pensil dipakai`);
  }
  await at("note-drawing-undo").click();
  ok((await saved()).length === before + 1, `${width}px: Urungkan membuang goresan terakhir`);
  const b = await paper();
  await pencil([[40, b.height - 30], [90, b.height - 26]]);
  await p.waitForTimeout(200);
  const roll = () => p.locator(".is-note .avc-paper").evaluate((e) => [e.scrollTop, e.scrollHeight - e.clientHeight]);
  ok((await roll())[1] > b.height * 0.3, `${width}px: kertas memanjang saat hampir penuh`);
  if (width < 1200) {
    await p.waitForTimeout(700);
    await touch([[[60, 100]], [[60, 70]], [[60, 40]]]);
    ok((await roll())[0] > 30, `${width}px: jari menggulung kertas`);
  }
  await layout("kertas panjang");
  await at("note-save").click();
  await p.waitForFunction(() => document.querySelector(".is-note [data-testid=note-save]")?.textContent.includes("Tersimpan"));
  ok((await (await c.request.get(`${B}/api/v1/study/notebook`)).json()).length === 1, `${width}px: Simpan di panel memasukkannya ke My Learning`);

  // Menonton sambil mencatat: panelnya tetap terbuka dan videonya tidak dimulai ulang
  await at("virtual-tab-explain").click();
  await at("explainer-start").waitFor();
  ok(await at("note-panel").isVisible(), `${width}px: panel tetap terbuka saat pindah ke Pembahasan`);
  await layout("Pembahasan");
  await at("explainer-start").click();
  await p.waitForTimeout(2500);
  await at("note-show").click();
  await at("virtual-notes").fill("Untuk minta izin, pakai bentuk て.");
  await layout("catatan ketik");
  await shot("video-ketik");
  await at("note-hide").click();
  const time = () => p.evaluate(() => Math.max(...[...document.querySelectorAll("video")].map((v) => v.currentTime)));
  const t0 = await time();
  await at("note-panel-close").click();
  ok((await at("note-panel").count()) === 0 && (await time()) >= t0 && t0 > 0, `${width}px: menutup panel tidak mengulang video`);
  await at("class-tool-note").click();
  await at("explainer-screen").click({ position: { x: 40, y: 20 } }).catch(() => {});
  await layout("video berjalan");
  await shot("video");

  await at("virtual-tab-notes").click();
  await at("note-panel").waitFor({ state: "detached" });
  await at("note-show").waitFor();
  ok((await at("class-tool-note").count()) === 0, `${width}px: di tab Catatan panelnya tidak dobel`);
  const wide = await p.locator(".ctb-page .avc-paper").evaluate((e) => e.querySelector("canvas").clientWidth / e.clientWidth);
  ok(wide > 0.97, `${width}px: coretan panjang tidak mengecil di tab Catatan`);
  await shot("tab");
  await at("note-show").click();
  ok((await at("virtual-notes").inputValue()).includes("minta izin"), `${width}px: catatannya sama dengan tab Catatan`);
  ok(!errors.length, `${width}px: tanpa galat halaman ${errors.slice(0, 2)}`);
  await c.close();
};
const sizes = [[1440, 900], [1180, 820], [820, 1180], [390, 844], [360, 740]].filter(([w]) => !process.env.ONLY || +process.env.ONLY === w);
for (const [w, h] of sizes) await run(w, h);
await browser.close();
console.log("SEMUA LULUS");
