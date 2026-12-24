// E2E docs/99: unduh video Sensei dari Add Material. Tampilannya sungguhan, sedangkan video dan jawaban servernya ditiru di browser.
// Alur servernya diuji di tests/test_explainer_videos.py (test_download_original_or_a_plain_copy_made_by_the_worker).
//   CLIP=<mp4 avatar>. SHOTS=<folder> menyimpan tangkapan layar.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { SHOTS, CLIP } = process.env;
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
// Tanpa locale UTF-8, Chromium di Linux tidak bisa menulis nama berkas berhuruf Jepang
const browser = await chromium.launch({ env: { ...process.env, LC_ALL: "C.UTF-8" } });
const errors = [];
const clip = readFileSync(CLIP);
// Berkasnya berada di alamat lain seperti object storage, dengan nama dari server
const store = createServer((_, r) => {
  r.writeHead(200, { "content-type": "video/mp4", "content-disposition": "attachment; filename*=UTF-8''%EF%BD%9E%E3%81%AB%E3%81%BB%E3%81%8B%E3%81%AA%E3%82%89%E3%81%AA%E3%81%84%20%28ja%29.mp4" });
  r.end(clip);
});
await new Promise((r) => store.listen(0, r));
const FILE = `http://localhost:${store.address().port}/unduh`;
const OLD = "00000000-0000-4000-8000-00000000000a";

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
  const base = { ...seed, id: OLD, status: "review", filename: "sensei.mp4", download: true, duration: 20, width: 960, height: 960, script: [], scenes: [{ start: 0, kind: "pattern", ref: null, focus_option: null, order: [], checked: false }],
    captions: said.map((s) => ({ ...s, tokens: [], big: false, note: false, role: null, n: null, ai: null })), heard: said, match: [{ score: null, heard: "" }], maker: null, material: null, version: 1,
    gestures: { status: "done", on: "original", expressions: [{ start: 0, end: 20, code: "ES" }], bases: [{ start: 9, end: 19, gestures: ["GB"], expression: "ES" }],
      gestures: [{ start: 0, end: 2, code: "GS", quality: "good", still: 0 }, { start: 2, end: 7.5, code: "GD", quality: "stiff", still: 4.5 }, { start: 7.5, end: 20, code: "GB", quality: "good", still: 0.8 }] } };
  let asked = 0, broken = true;
  await page.route(new RegExp("/api/v1/admin/explainer-videos(/|$|\\?)"), async (r) => {
    const path = new URL(r.request().url()).pathname.split("/explainer-videos")[1] ?? "";
    const json = (j, status = 200) => r.fulfill({ status, json: j });
    if (path === "") return json([{ id: OLD, key, kind: "grammar", title: base.title, lang: "ja", status: "review", progress: 100, maker: null, fixed: 1, repair: false, created_at: "2026-12-24T01:00:00Z" }]);
    if (path === `/${OLD}`) return json(base);
    if (path === `/${OLD}/download`) {
      if (broken) return json({ error: { code: "worker_unavailable", message: "AI Worker sedang tidak bisa dihubungi" } }, 503);
      return json(asked++ ? { state: "ready", url: FILE } : { state: "making", url: null });
    }
    return r.continue();
  });
  await page.route(`**/study/explainers/videos/*/url`, (r) => r.fulfill({ json: { url: `${B}/__clip.mp4`, expires_in: 3600 } }));
  await page.route("**/__clip.mp4", (r) => r.fulfill({ contentType: "video/mp4", body: clip }));

  await page.goto(`${B}/course/add-material?section=explainer&explain=${encodeURIComponent(key)}`);
  await at("exv-items").locator("button").first().click();
  await at("exv-download").waitFor();
  ok((await at("exv-download-note").innerText()).includes("tanpa papan tulis"), `${size}: isi berkas unduhan dijelaskan`);
  await page.waitForTimeout(1500);
  await shot("1-tombol-unduh", "[data-testid=exv-review]");
  await at("exv-download").scrollIntoViewIfNeeded();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-tombol-${size}.png` });
  await fits("tombol unduh");
  await at("exv-download").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=exv-download-note]")?.textContent.includes("tidak bisa dihubungi"));
  ok(await at("exv-download").isEnabled(), `${size}: gangguan ditulis dan tombolnya bisa ditekan lagi`);
  broken = false;
  const wait = page.waitForEvent("download");
  await at("exv-download").click();
  await page.waitForSelector("[data-testid=exv-download][data-state=making]");
  ok(await at("exv-download").isDisabled(), `${size}: menunggu berkas yang sedang disiapkan`);
  const file = await wait;
  ok(file.suggestedFilename().endsWith("にほかならない (ja).mp4") && readFileSync(await file.path()).equals(clip), `${size}: berkas utuh terunduh dengan judulnya (${file.suggestedFilename()})`);
  await page.waitForSelector("[data-testid=exv-download][data-state=done]");
  ok(page.url().includes("/course/add-material"), `${size}: halaman tidak berpindah`);
  ok(!(await page.locator("body").innerText()).includes("explainer.video."), `${size}: semua teks punya terjemahan`);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.request.delete(`${api}/${seed.id}`);
  await ctx.close();
}
ok(!errors.length, `tidak ada error halaman ${errors.join(" ")}`);
await browser.close();
store.close();
