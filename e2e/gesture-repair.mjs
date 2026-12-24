// E2E docs/95: ganti gerakan tangan video yang kaku. Tampilannya sungguhan, sedangkan video, pembacaan gestur, harga, dan HeyGen ditiru di browser.
// Alur servernya diuji di tests/test_video_maker.py (test_stiff_gestures_are_replaced).
//   CLIP=<mp4 avatar> VOICE=<mp3>. SHOTS=<folder> menyimpan tangkapan layar.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, CLIP, VOICE } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch();
const errors = [];
const clip = readFileSync(CLIP), voice = readFileSync(VOICE);
const OLD = "00000000-0000-4000-8000-00000000000a", NEW = "00000000-0000-4000-8000-00000000000b", GOOD = "00000000-0000-4000-8000-000000000002";

for (const [size, viewport] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport, locale: "id-ID", deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const at = (id) => page.locator(`[data-testid=${id}]`);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem("manabi.locale", "id"));
  await page.goto(`${B}/login`);
  await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
  await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
  await page.click("[data-testid=auth-submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  const shot = async (name, sel) => {
    if (!SHOTS) return;
    await page.locator(sel).evaluate((e) => { e.style.scrollMarginTop = "90px"; e.scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${name}-${size}.png` });
  };
  const fits = async (what) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${size}: ${what} tanpa geser samping`);
  const api = `${B}/api/v1/admin/explainer-videos`;
  const g = (await (await page.request.get(`${B}/api/v1/grammar`)).json()).find((x) => x.pattern.includes("にほかならない"));
  const key = `grammar:${g.id}`;
  const made = await page.request.post(`${api}/draft`, { data: { key, lang: "ja" } });
  ok(made.ok(), `${size}: bentuk data diambil dari server`);
  const seed = await made.json();
  const said = [{ start: 0, end: 4, text: "皆さん、こんにちは。" }, { start: 4, end: 9, text: "今日のテーマは「～にほかならない」です。" }];
  const base = { ...seed, id: OLD, status: "review", filename: "kaku.mp4", duration: 20, width: 960, height: 960, script: [], scenes: [{ start: 0, kind: "pattern", ref: null, focus_option: null, order: [], checked: false }],
    captions: said.map((s) => ({ ...s, tokens: [], big: false, note: false, role: null, n: null, ai: null })), heard: said, match: [{ score: null, heard: "" }], maker: null, material: null, version: 1,
    gestures: { status: "done", on: "original", expressions: [{ start: 0, end: 20, code: "ES" }], bases: [{ start: 9, end: 19, gestures: ["GB"], expression: "ES" }],
      gestures: [{ start: 0, end: 2, code: "GS", quality: "good", still: 0 }, { start: 2, end: 7.5, code: "GD", quality: "stiff", still: 4.5 }, { start: 7.5, end: 20, code: "GB", quality: "good", still: 0.8 }] } };
  const fixed = { ...base, id: NEW, status: "draft", parent_id: OLD, filename: "", gestures: null,
    maker: { state: "idle", written: true, unsourced: false, error: null, mode: null, says: [], style: null, sample: null, stale: false, sheet: false, repair: true, rates: {}, track: { id: "asli-1", state: "ready", done: 1, total: 1, seconds: 20, error: null, voice: null, own: true } } };
  let repaired = false, sent = null;
  const rows = () => [...(repaired ? [fixed] : []), base].map((x) => ({ id: x.id, key, kind: "grammar", title: x.title, lang: "ja", status: x.id === NEW && sent ? "processing" : x.status, progress: 0, maker: null, fixed: 0, repair: x.id === NEW, created_at: "2026-12-24T01:00:00Z" }));
  await page.route(new RegExp("/api/v1/admin/explainer-videos(/|$|\\?)"), async (r) => {
    const path = new URL(r.request().url()).pathname.split("/explainer-videos")[1] ?? "";
    const json = (j, status = 200) => r.fulfill({ status, json: j });
    if (path === "") return json(rows());
    if (path === "/voices") return json({ items: [], char_price: 0, minute: null, note: null });
    if (path === "/bases") return json([...(new URL(r.request().url()).searchParams.get("repair") === NEW ? [] : [{ id: OLD, title: "～にほかならない", lang: "ja", duration: 20, status: "review", url: `${B}/__clip.mp4`, good: [9, 19] }]), { id: GOOD, title: "～ないでください", lang: "ja", duration: 60, status: "approved", url: `${B}/__clip.mp4`, good: [12, 48.5] }]);
    if (path === "/avatars") return json({ items: [], note: null });
    if (path === `/${OLD}`) return json(base);
    if (path === `/${NEW}`) return json(sent ? { ...fixed, status: "processing", maker: { ...fixed.maker, state: "wait", mode: "speed" } } : fixed);
    if (path === `/${OLD}/repair`) { repaired = true; return json(fixed, 201); }
    if (path === `/${NEW}/track-url`) return json({ url: `${B}/__voice.mp3`, expires_in: 3600 });
    if (path === `/${NEW}/price`) return json({ mode: "speed", seconds: 20, cost: 0.28, unit: "usd", official: true, balance: "$5.00", key_ready: true, note: null });
    if (path === `/${NEW}/make`) { sent = r.request().postDataJSON(); return json({ ...fixed, status: "processing", maker: { ...fixed.maker, state: "submit", mode: "speed", retry: "Kiriman ke HeyGen terlalu lama" } }, 202); }
    return r.continue();
  });
  await page.route(`**/study/explainers/videos/*/url`, (r) => r.fulfill({ json: { url: `${B}/__clip.mp4`, expires_in: 3600 } }));
  await page.route("**/__clip.mp4", (r) => r.fulfill({ contentType: "video/mp4", body: clip }));
  await page.route("**/__voice.mp3", (r) => r.fulfill({ contentType: "audio/mpeg", body: voice }));

  await page.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(key)}`);
  await at("exv-items").locator("button").first().click();
  await at("exg-repair").waitFor();
  ok((await at("exg-stiff").innerText()).includes("1 bagian kaku"), `${size}: bagian yang kaku disebutkan`);
  await shot("1-kartu-gestur", "[data-testid=exg]");
  await fits("kartu gestur");
  await at("exg-repair").click();
  await at("exr").waitFor();
  ok(await at("exv-script").count() === 0 && await at("exm-source-write").count() === 0 && await at("exm-voice-make").count() === 0, `${size}: suara dan naskah tidak perlu dibuat lagi`);
  await at("exm-audio").waitFor();
  const picked = at("exm-base").filter({ has: page.locator("input:checked") });
  ok((await picked.innerText()).includes("ないでください") && await at("exm-from").inputValue() === "0:12.0", `${size}: gerakan bagus terpanjang terpilih otomatis`);
  ok(await at("exm-base").filter({ hasText: "にほかならない" }).count() === 0, `${size}: video yang diperbaiki tidak ditawarkan sebagai sumber gerakannya`);
  await page.waitForFunction(() => document.querySelector("[data-testid=exm-make]")?.textContent.includes("$0.28"));
  ok(await at("exm-make").isEnabled(), `${size}: biaya terlihat sebelum tombol ditekan`);
  ok(!(await page.locator("body").innerText()).includes("explainer.video."), `${size}: semua teks punya terjemahan`);
  await shot("2-ganti-gerakan", "[data-testid=exr]");
  await fits("penggantian gerakan");
  ok(await at("exv-repaired").count() === 1, `${size}: daftar menandai versi perbaikan`);
  await at("exr-back").click();
  await at("exg-repair").click();
  await at("exm-make").click();
  await page.waitForSelector("[data-testid=exv-review][data-status=processing]");
  ok((await at("exv-again").innerText()).includes("dicoba lagi"), `${size}: gangguan pengiriman terlihat`);
  ok(sent.base_id === GOOD && sent.track === "asli-1" && sent.end === 48.5, `${size}: gerakan dan suara asli terkirim`);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.request.delete(`${api}/${seed.id}`);
  await ctx.close();
}
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
