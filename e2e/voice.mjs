// E2E suara video pembahasan (docs/61): satu naskah approved diputar di Kelas Virtual sampai habis memakai mesin suara
// asli. Login sengaja kedaluwarsa (jalankan backend dengan ACCESS_TOKEN_TTL_MINUTES=1) dan sebagian permintaan audio
// dijawab 503 seperti saat deploy. Yang diperiksa: suara server dipakai di semua adegan, tidak ada henti lebih dari
// MAX_GAP detik, jeda lalu lanjut dari detik yang sama. KEY=grammar:<id> LANG_ID=id|en|ja (mode = naskah yang terakhir disetujui) SPEED=1.
import { createRequire } from "node:module";
import { choose } from "./player-menu.mjs";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || "/opt/node-tools/node_modules/playwright")); }
const B = process.env.BASE_URL || "http://localhost:3000";
const { KEY, LANG_ID = "id", SPEED = "1", SHOTS } = process.env;
const MAX_GAP = Number(process.env.MAX_GAP || 6);
const ok = (c, m) => { if (!c) throw new Error(m); console.log("✓", m); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "id-ID" })).newPage();
// Keras-pelan suara dibaca dari analisis audio pemutar (papannya tanpa foto Sensei sejak docs/141)
await page.addInitScript(() => {
  const read = AnalyserNode.prototype.getFloatTimeDomainData;
  AnalyserNode.prototype.getFloatTimeDomainData = function (buf) {
    read.call(this, buf);
    window.__level = Math.sqrt(buf.reduce((n, x) => n + x * x, 0) / buf.length) * 11;
    window.__levelAt = performance.now();
  };
});
const seen = {};
let n = 0;
page.on("response", (r) => { if (r.url().includes("/audio/")) seen[r.status()] = (seen[r.status()] || 0) + 1; });
await page.route("**/study/explainers/*/audio/**", (route) => (++n % 4 === 2 ? route.fulfill({ status: 503, body: "{}" }) : route.continue()));
await page.goto(`${B}/login`);
await page.fill("#identifier", process.env.E2E_EMAIL || "demo@example.com");
await page.fill("#password", process.env.E2E_PASSWORD || "DemoPass123!");
await page.click("[data-testid=auth-submit]");
await page.waitForURL((u) => !u.pathname.startsWith("/login"));
await page.goto(`${B}/grammar/learn?level=${process.env.LEVEL || 1}&point=${KEY.split(":")[1]}`);
await page.click("[data-testid=virtual-class-enter]");
await page.click("[data-testid=virtual-tab-explain]");
await choose(page, "lang", `explainer-lang-${LANG_ID}`);
await choose(page, "speed", `explainer-speed-${SPEED}`);
await page.evaluate(() => {
  // Catat tiap 100 ms: adegan, posisi, keras suara
  window.__v = [];
  setInterval(() => {
    const p = document.querySelector("[data-testid=explainer-player]");
    const m = performance.now() - (window.__levelAt || -1000) < 200 ? window.__level : 0;
    window.__v.push({ t: performance.now(), m, on: p.dataset.playing === "true", v: p.dataset.voice, s: document.querySelector(".exp-count").textContent });
  }, 100);
});
const begin = Date.now();
await page.click("[data-testid=explainer-start]");
await page.waitForSelector("[data-testid=explainer-player][data-voice=server]", { timeout: 90000 });
console.log("suara pertama terdengar setelah", ((Date.now() - begin) / 1000).toFixed(1), "detik");
await page.waitForTimeout(1200);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/voice-${LANG_ID}.png` });
const width = () => page.evaluate(() => Number(document.querySelector("[data-testid=explainer-track]").dataset.at));
const w1 = await width();
await page.click("[data-testid=explainer-play]");
await page.waitForTimeout(1200);
await page.click("[data-testid=explainer-play]");
await page.waitForTimeout(900);
ok((await width()) >= w1, `jeda lalu lanjut dari titik yang sama (${w1} lalu ${await width()})`);
await page.waitForSelector("[data-testid=explainer-player][data-playing=false]", { timeout: 15 * 60000 });
const log = (await page.evaluate(() => window.__v)).filter((x) => x.on);
let gap = 0, since = null, at = "";
for (const x of log) {
  if (since === null && x.m <= 0.03) continue; // menyiapkan suara pertama dihitung terpisah di atas
  if (x.m > 0.03) { since = x.t; continue; }
  if (x.t - since > gap) { gap = x.t - since; at = x.s; }
}
const last = log.at(-1).s.trim().split("≈")[0];
console.log("lama putar", ((log.at(-1).t - log[0].t) / 1000).toFixed(0), "detik, jawaban audio", JSON.stringify(seen));
ok(last.split("/")[0].trim() === last.split("/")[1].trim(), `sampai adegan terakhir (${last.trim()})`);
ok(log.slice(100).every((x) => x.v === "server"), "semua adegan memakai suara server");
ok(gap < MAX_GAP * 1000, `hening terlama ${(gap / 1000).toFixed(1)} detik (adegan ${at.trim()})`);
await browser.close();
